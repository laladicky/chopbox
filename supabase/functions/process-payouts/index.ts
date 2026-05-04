import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAdminUser, requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { createTransferRecipient, initiateTransfer } from "../_shared/paystack.ts";

type PayoutRequest = {
  id: string;
  beneficiary_profile_id: string;
  beneficiary_role: string;
  total_amount_mc: number;
  payout_reference: string | null;
};

type BeneficiaryProfile = {
  id: string;
  role: string;
  full_name: string | null;
  business_name: string | null;
  momo_network: string | null;
  momo_number: string | null;
  paystack_recipient_code: string | null;
};

type PayoutBalance = {
  available_amount_ghs?: number | string;
  reserved_amount_ghs?: number | string;
};

function buildTransferReference(payoutRequestId: string) {
  const compactId = payoutRequestId.replace(/-/g, "").slice(0, 24).toLowerCase();
  return `cbxpo-${Date.now()}-${compactId}`.slice(0, 50);
}

async function resolveActorProfileId(request: Request) {
  const processSecret = Deno.env.get("PAYOUT_PROCESS_SECRET");
  const providedSecret = request.headers.get("x-process-secret") ?? request.headers.get("x-cron-secret");

  if (processSecret && providedSecret === processSecret) {
    const configuredActor = Deno.env.get("PAYOUT_ADMIN_PROFILE_ID");

    if (configuredActor) {
      return configuredActor;
    }

    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data?.id) {
      throw new Error("No admin profile found for automated payout processing");
    }

    return data.id;
  }

  const user = await requireAuthenticatedUser(request);
  const adminProfile = await requireAdminUser(user);

  return adminProfile.id;
}

function beneficiaryName(profile: BeneficiaryProfile) {
  return profile.business_name || profile.full_name || "ChopBox Partner";
}

function toCents(amount: number) {
  return Math.round(amount * 100);
}

async function validatePayoutSafety(
  supabase: ReturnType<typeof createServiceRoleClient>,
  payout: PayoutRequest,
) {
  const { data: payoutItems, error: itemsError } = await supabase
    .from("payout_request_items")
    .select("amount_mc")
    .eq("payout_request_id", payout.id);

  if (itemsError) {
    throw new Error(itemsError.message);
  }

  const reservedForThisRequest = (payoutItems ?? []).reduce(
    (sum, item) => sum + Number(item.amount_mc ?? 0),
    0,
  );
  const requestedAmount = Number(payout.total_amount_mc);

  if (toCents(reservedForThisRequest) !== toCents(requestedAmount)) {
    throw new Error("Payout request items do not match requested payout total");
  }

  const { data: balance, error: balanceError } = await supabase.rpc("get_available_payout_balance", {
    p_actor_profile_id: payout.beneficiary_profile_id,
  });

  if (balanceError) {
    throw new Error(balanceError.message);
  }

  const availableAmount = Number((balance as PayoutBalance)?.available_amount_ghs ?? 0);
  const mathematicallyAvailableBeforeThisRequest = availableAmount + reservedForThisRequest;

  if (toCents(requestedAmount) > toCents(mathematicallyAvailableBeforeThisRequest)) {
    throw new Error("Requested payout exceeds mathematically available balance");
  }

  return {
    requestedAmount,
    reservedForThisRequest,
    availableAmount,
    mathematicallyAvailableBeforeThisRequest,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    let targetPayoutRequestId: string | null = null;

    try {
      const payload = await request.clone().json();
      targetPayoutRequestId = typeof payload?.payout_request_id === "string"
        ? payload.payout_request_id
        : null;
    } catch {
      targetPayoutRequestId = null;
    }

    const actorProfileId = await resolveActorProfileId(request);
    const supabase = createServiceRoleClient();

    let payoutQuery = supabase
      .from("payout_requests")
      .select("id, beneficiary_profile_id, beneficiary_role, total_amount_mc, payout_reference")
      .eq("status", "requested")
      .is("payout_reference", null)
      .order("requested_at", { ascending: true });

    if (targetPayoutRequestId) {
      payoutQuery = payoutQuery.eq("id", targetPayoutRequestId);
    }

    const { data: payoutRequests, error: payoutError } = await payoutQuery;

    if (payoutError) {
      throw new Error(payoutError.message);
    }

    const results = [];

    for (const payout of (payoutRequests ?? []) as PayoutRequest[]) {
      let claimedTransferReference: string | null = null;

      try {
        const safety = await validatePayoutSafety(supabase, payout);

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("id, role, full_name, business_name, momo_network, momo_number, paystack_recipient_code")
          .eq("id", payout.beneficiary_profile_id)
          .single();

        if (profileError || !profile) {
          throw new Error(profileError?.message ?? "Beneficiary profile not found");
        }

        const beneficiary = profile as BeneficiaryProfile;

        if (!beneficiary.momo_network || !beneficiary.momo_number) {
          throw new Error("Beneficiary is missing Mobile Money payout details");
        }

        let recipientCode = beneficiary.paystack_recipient_code;

        if (!recipientCode) {
          recipientCode = await createTransferRecipient(
            beneficiaryName(beneficiary),
            beneficiary.momo_number,
            beneficiary.momo_network,
          );

          const { error: recipientUpdateError } = await supabase
            .from("profiles")
            .update({
              paystack_recipient_code: recipientCode,
              updated_at: new Date().toISOString(),
            })
            .eq("id", beneficiary.id);

          if (recipientUpdateError) {
            throw new Error(recipientUpdateError.message);
          }
        }

        const transferReference = buildTransferReference(payout.id);

        const { data: claimedPayout, error: claimError } = await supabase
          .from("payout_requests")
          .update({
            status: "approved",
            approved_at: new Date().toISOString(),
            approved_by_profile_id: actorProfileId,
            payout_reference: transferReference,
            admin_note: "Automated payout approved after balance validation. Awaiting Paystack transfer webhook.",
          })
          .eq("id", payout.id)
          .eq("status", "requested")
          .is("payout_reference", null)
          .select("id")
          .maybeSingle();

        if (claimError) {
          throw new Error(claimError.message);
        }

        if (!claimedPayout?.id) {
          throw new Error("Payout request was already claimed for processing");
        }

        claimedTransferReference = transferReference;

        const transferResponse = await initiateTransfer(
          safety.requestedAmount,
          recipientCode,
          transferReference,
        );

        const { error: payoutUpdateError } = await supabase
          .from("payout_requests")
          .update({
            admin_note: "Paystack transfer initiated. Awaiting transfer.success webhook.",
          })
          .eq("id", payout.id)
          .eq("status", "approved")
          .eq("payout_reference", transferReference);

        if (payoutUpdateError) {
          throw new Error(payoutUpdateError.message);
        }

        results.push({
          payout_request_id: payout.id,
          transfer_reference: transferReference,
          paystack_status: transferResponse?.data?.status ?? null,
          validated_amount_ghs: safety.requestedAmount,
          status: "initiated",
        });
      } catch (error) {
        if (claimedTransferReference) {
          await supabase
            .from("payout_requests")
            .update({
              admin_note: `Automated payout processing failed after claim: ${
                error instanceof Error ? error.message : "Unexpected error"
              }`,
            })
            .eq("id", payout.id)
            .eq("payout_reference", claimedTransferReference);
        }

        results.push({
          payout_request_id: payout.id,
          status: "failed_to_initiate",
          error: error instanceof Error ? error.message : "Unexpected error",
        });
      }
    }

    return jsonResponse({
      data: {
        processed: results.length,
        results,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
