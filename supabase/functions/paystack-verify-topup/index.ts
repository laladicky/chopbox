import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { verifyPaystackTransaction } from "../_shared/paystack.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.reference !== "string" || payload.reference.trim() === "") {
    throw new Error("reference is required");
  }

  return {
    reference: payload.reference.trim(),
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const { reference } = parsePayload(await readJson<unknown>(request));
    const supabase = createServiceRoleClient();

    const { data: paymentTransaction, error: paymentError } = await supabase
      .from("payment_transactions")
      .select("id, profile_id, wallet_account_id, external_reference, gross_amount_ghs, credits_issued_mc, status, metadata, completed_at")
      .eq("external_reference", reference)
      .eq("profile_id", user.id)
      .single();

    if (paymentError || !paymentTransaction) {
      throw new Error(paymentError?.message ?? "Payment transaction not found");
    }

    if (!paymentTransaction.metadata?.paystack_topup) {
      throw new Error("Payment transaction is not a Paystack top-up");
    }

    const { data: existingLedger } = await supabase
      .from("wallet_ledger")
      .select("id")
      .eq("payment_transaction_id", paymentTransaction.id)
      .eq("entry_type", "topup")
      .maybeSingle();

    if (existingLedger) {
      return jsonResponse({
        data: {
          payment_transaction_id: paymentTransaction.id,
          reference,
          status: "succeeded",
          already_credited: true,
        },
      });
    }

    const paystackResponse = await verifyPaystackTransaction(reference);
    const transactionData = paystackResponse?.data ?? {};
    const verifiedAmount = Number(transactionData.amount ?? 0);
    const expectedAmount = Number(paymentTransaction.gross_amount_ghs) * 100;

    if (transactionData.reference !== reference) {
      throw new Error("Paystack verification reference mismatch");
    }

    if (String(transactionData.currency ?? "").toUpperCase() !== "GHS") {
      throw new Error("Paystack transaction currency mismatch");
    }

    if (verifiedAmount !== expectedAmount) {
      throw new Error("Paystack transaction amount mismatch");
    }

    if (transactionData.status !== "success") {
      await supabase
        .from("payment_transactions")
        .update({
          metadata: {
            ...paymentTransaction.metadata,
            paystack_verification_status: transactionData.status ?? null,
          },
        })
        .eq("id", paymentTransaction.id);

      throw new Error("Paystack has not confirmed this payment as successful");
    }

    if (paymentTransaction.status !== "succeeded") {
      const { error: updateError } = await supabase
        .from("payment_transactions")
        .update({
          status: "succeeded",
          completed_at: new Date().toISOString(),
          metadata: {
            ...paymentTransaction.metadata,
            paystack_verification_status: transactionData.status,
            paystack_paid_at: transactionData.paid_at ?? null,
            paystack_channel: transactionData.channel ?? null,
          },
        })
        .eq("id", paymentTransaction.id);

      if (updateError) {
        throw new Error(updateError.message);
      }
    }

    try {
      const { error: creditError } = await supabase.rpc("topup_wallet_credits", {
        p_payment_transaction_id: paymentTransaction.id,
        p_description: "Paystack wallet top-up",
        p_metadata: {
          paystack_topup: true,
          paystack_reference: reference,
        },
      });

      if (creditError) {
        throw new Error(creditError.message);
      }
    } catch (error) {
      const { data: creditedLedger } = await supabase
        .from("wallet_ledger")
        .select("id")
        .eq("payment_transaction_id", paymentTransaction.id)
        .eq("entry_type", "topup")
        .maybeSingle();

      if (!creditedLedger) {
        throw error;
      }
    }

    return jsonResponse({
      data: {
        payment_transaction_id: paymentTransaction.id,
        reference,
        status: "succeeded",
        credits_issued_mc: paymentTransaction.credits_issued_mc,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
