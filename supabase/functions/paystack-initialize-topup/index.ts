import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { initializePaystackTransaction } from "../_shared/paystack.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.amount_ghs !== "number" || !Number.isFinite(payload.amount_ghs) || payload.amount_ghs <= 0) {
    throw new Error("amount_ghs must be a positive number");
  }

  if (typeof payload.callback_url !== "string" || payload.callback_url.trim() === "") {
    throw new Error("callback_url is required");
  }

  return {
    amountGhs: Math.round(payload.amount_ghs),
    callbackUrl: payload.callback_url.trim(),
  };
}

function buildReference() {
  return `cbxps-${Date.now()}-${crypto.randomUUID().replace(/-/g, "")}`;
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const { amountGhs, callbackUrl } = parsePayload(await readJson<unknown>(request));

    if (!user.email) {
      throw new Error("Authenticated user email is required for Paystack checkout");
    }

    const supabase = createServiceRoleClient();
    const { data: wallet, error: walletError } = await supabase
      .from("wallet_accounts")
      .select("id")
      .eq("profile_id", user.id)
      .single();

    if (walletError || !wallet) {
      throw new Error(walletError?.message ?? "Wallet account not found");
    }

    const reference = buildReference();
    const paystackResponse = await initializePaystackTransaction({
      email: user.email,
      amountSubunit: amountGhs * 100,
      reference,
      callbackUrl,
      metadata: {
        chopbox_topup: true,
        profile_id: user.id,
        wallet_account_id: wallet.id,
      },
    });

    const { data: paymentTransaction, error: insertError } = await supabase
      .from("payment_transactions")
      .insert({
        profile_id: user.id,
        wallet_account_id: wallet.id,
        provider_type: "other",
        external_reference: reference,
        gross_amount_ghs: amountGhs,
        credits_issued_mc: Number(amountGhs.toFixed(2)),
        status: "pending",
        metadata: {
          paystack_topup: true,
          authorization_url: paystackResponse?.data?.authorization_url ?? null,
          access_code: paystackResponse?.data?.access_code ?? null,
        },
      })
      .select("id")
      .single();

    if (insertError || !paymentTransaction) {
      throw new Error(insertError?.message ?? "Failed to create payment transaction");
    }

    return jsonResponse({
      data: {
        payment_transaction_id: paymentTransaction.id,
        reference,
        authorization_url: paystackResponse?.data?.authorization_url,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
