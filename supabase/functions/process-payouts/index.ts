import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAdminUser, requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { createTransferRecipient, paystackMode, sendTransfer, verifyTransfer } from "../_shared/paystack.ts";

// Actions:
//   preview  who would be paid, held or rolled over. Changes nothing. The default.
//   check    asks Paystack what happened to transfers already sent.
//   run      prepares and sends one role's payouts. Scheduler only, and only while
//            payout_settings.auto_send_enabled is true. The database makes every pay or hold decision.

type Supabase = ReturnType<typeof createServiceRoleClient>;

const ROLES = ["vendor", "rider"];
// Leave a transfer alone this long before trusting "Paystack has never heard of it".
const SETTLE_MS = 10 * 60 * 1000;

async function callRpc(supabase: Supabase, name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}

async function isScheduler(request: Request, supabase: Supabase) {
  const secret = request.headers.get("x-process-secret");
  return Boolean(secret) && (await callRpc(supabase, "check_payout_process_secret", { p_secret: secret })) === true;
}

async function record(supabase: Supabase, reference: string, outcome: string, note: string) {
  await callRpc(supabase, "record_payout_transfer", { p_reference: reference, p_outcome: outcome, p_note: note });
  return { reference, outcome, note };
}

// Only an explicit answer from Paystack counts as success or failure. Anything unclear stays pending for the next check.
async function checkTransfer(supabase: Supabase, reference: string, amountGhs: number, canTrustMissing: boolean) {
  const result = await verifyTransfer(reference);

  if (result.status === "success") {
    if (result.amountSubunit !== Math.round(amountGhs * 100)) {
      return record(supabase, reference, "pending", "Paystack reports a different amount. Check this payout in Paystack.");
    }
    return record(supabase, reference, "success", "Paid automatically. Paystack confirmed it.");
  }
  if (["failed", "reversed", "abandoned", "blocked", "rejected"].includes(result.status)) {
    return record(supabase, reference, "failed", `Paystack did not pay this: ${result.message}`);
  }
  if (result.status === "not_found" && canTrustMissing) {
    return record(supabase, reference, "failed", "Paystack has no record of this transfer, so nothing was sent.");
  }
  if (result.status === "otp") {
    return record(supabase, reference, "pending", "Paystack is waiting for a one-time code. Finish it in Paystack.");
  }
  return { reference, outcome: "pending", note: `Waiting on Paystack (${result.status}).` };
}

async function checkOpenTransfers(supabase: Supabase) {
  const { data, error } = await supabase
    .from("payout_requests")
    .select("payout_reference, total_amount_mc, approved_at")
    .eq("source", "automatic")
    .eq("status", "approved")
    .in("transfer_status", ["sending", "pending"])
    .order("approved_at", { ascending: true });
  if (error) throw new Error(error.message);

  const results = [];
  for (const row of data ?? []) {
    try {
      const isOld = Date.now() - new Date(row.approved_at).getTime() > SETTLE_MS;
      results.push(await checkTransfer(supabase, row.payout_reference, Number(row.total_amount_mc), isOld));
    } catch (error) {
      results.push({ reference: row.payout_reference, outcome: "pending", note: error instanceof Error ? error.message : "Check failed" });
    }
  }
  return results;
}

async function sendPayout(supabase: Supabase, payoutRequestId: string) {
  const claim = await callRpc(supabase, "claim_automatic_payout", { p_payout_request_id: payoutRequestId });
  if (!claim?.claimed) {
    return { payout_request_id: payoutRequestId, outcome: "held", note: (claim?.reasons ?? []).join(", ") };
  }

  let recipientCode = claim.recipient_code as string | null;
  if (!recipientCode) {
    try {
      recipientCode = await createTransferRecipient(claim.name, claim.momo_number, claim.momo_network);
    } catch (error) {
      // No transfer has been asked for yet, so this is a definite failure.
      return record(supabase, claim.reference, "failed", `Could not register the number with Paystack: ${error instanceof Error ? error.message : "unknown error"}`);
    }
    // Saved only if the number is still the one just registered. If saving fails it is registered again next time.
    await supabase
      .from("profiles")
      .update({ paystack_recipient_code: recipientCode })
      .eq("id", claim.profile_id)
      .eq("momo_number", claim.momo_number)
      .eq("momo_network", claim.momo_network);
  }

  const sent = await sendTransfer(Number(claim.amount_ghs), recipientCode, claim.reference);
  if (sent.outcome === "accepted") {
    return record(supabase, claim.reference, "pending", sent.status === "otp"
      ? "Paystack is waiting for a one-time code. Finish it in Paystack."
      : "Sent to Paystack. Waiting for it to confirm.");
  }
  if (sent.outcome === "refused") {
    // Paystack said no outright. Confirm by reference, in case an earlier attempt did go through.
    try {
      const checked = await verifyTransfer(claim.reference);
      if (checked.status === "not_found") {
        return record(supabase, claim.reference, "failed", `Paystack refused this payout: ${sent.message}`);
      }
    } catch {
      // Unclear, so leave it for the next check.
    }
  }
  return record(supabase, claim.reference, "pending", `No clear answer from Paystack yet: ${sent.message}`);
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const payload = await request.json().catch(() => ({}));
    const action = payload?.action ?? "preview";
    const supabase = createServiceRoleClient();
    const scheduler = await isScheduler(request, supabase);

    if (!scheduler) {
      await requireAdminUser(await requireAuthenticatedUser(request));
    }

    if (action === "preview") {
      const { data: settings, error } = await supabase.from("payout_settings").select("auto_send_enabled").single();
      if (error) throw new Error(error.message);
      const [vendor, rider] = await Promise.all(
        ROLES.map((role) => callRpc(supabase, "preview_automatic_payouts", { p_role: role })),
      );
      return jsonResponse({ data: { enabled: settings.auto_send_enabled, paystack_mode: paystackMode(), vendor, rider } });
    }

    if (action === "check") {
      return jsonResponse({ data: { checked: await checkOpenTransfers(supabase) } });
    }

    if (action !== "run") throw new Error("Unknown action");
    if (!scheduler) throw new Error("Only the payout schedule can send payouts");
    if (!ROLES.includes(payload?.role)) throw new Error("role must be vendor or rider");

    const checked = await checkOpenTransfers(supabase);
    const prepared = await callRpc(supabase, "prepare_automatic_payouts", { p_role: payload.role });

    const results = [];
    for (const payoutRequestId of prepared.pay as string[]) {
      try {
        results.push(await sendPayout(supabase, payoutRequestId));
      } catch (error) {
        results.push({ payout_request_id: payoutRequestId, outcome: "error", note: error instanceof Error ? error.message : "Unexpected error" });
      }
    }

    return jsonResponse({
      data: { enabled: prepared.enabled, held: prepared.held, rolled_over: prepared.rolled_over, results, checked },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
