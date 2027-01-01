const PAYSTACK_BASE_URL = "https://api.paystack.co";

function getPaystackSecretKey() {
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");

  if (!secretKey) {
    throw new Error("Missing PAYSTACK_SECRET_KEY");
  }

  return secretKey;
}

export async function initializePaystackTransaction(payload: {
  email: string;
  amountSubunit: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}) {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getPaystackSecretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: payload.email,
      amount: String(payload.amountSubunit),
      currency: "GHS",
      reference: payload.reference,
      callback_url: payload.callbackUrl,
      metadata: payload.metadata ?? {},
    }),
  });

  const body = await response.json();

  if (!response.ok || body?.status !== true) {
    throw new Error(body?.message ?? "Failed to initialize Paystack transaction");
  }

  return body;
}

export async function verifyPaystackTransaction(reference: string) {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${getPaystackSecretKey()}`,
    },
  });

  const body = await response.json();

  if (!response.ok || body?.status !== true) {
    throw new Error(body?.message ?? "Failed to verify Paystack transaction");
  }

  return body;
}

function normalizeMomoBankCode(momo_network: string) {
  const network = momo_network.trim().toUpperCase();

  if (network === "MTN") return "MTN";
  if (network === "VOD" || network === "VODAFONE") return "VOD";
  if (network === "ATL" || network === "AIRTELTIGO" || network === "AIRTEL TIGO") return "ATL";

  throw new Error("Unsupported mobile money network");
}

export async function createTransferRecipient(
  name: string,
  momo_number: string,
  momo_network: string,
) {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transferrecipient`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getPaystackSecretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "mobile_money",
      name,
      account_number: momo_number,
      bank_code: normalizeMomoBankCode(momo_network),
      currency: "GHS",
    }),
  });

  const body = await response.json();

  if (!response.ok || body?.status !== true) {
    throw new Error(body?.message ?? "Failed to create Paystack transfer recipient");
  }

  const recipientCode = body?.data?.recipient_code;

  if (typeof recipientCode !== "string" || recipientCode.trim() === "") {
    throw new Error("Paystack did not return a recipient_code");
  }

  return recipientCode;
}

// Whether the configured key moves real money. Never returns the key itself.
export function paystackMode() {
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
  if (secretKey.startsWith("sk_live_")) return "live";
  if (secretKey.startsWith("sk_test_")) return "test";
  return secretKey ? "unknown" : "missing";
}

// accepted: Paystack took it. refused: Paystack said no. unclear: it may or may not have gone through.
export async function sendTransfer(amount_ghs: number, recipient_code: string, reference: string) {
  if (!Number.isFinite(amount_ghs) || amount_ghs <= 0) {
    throw new Error("amount_ghs must be a positive number");
  }

  const secretKey = getPaystackSecretKey();

  try {
    const response = await fetch(`${PAYSTACK_BASE_URL}/transfer`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "balance",
        amount: Math.round(amount_ghs * 100),
        recipient: recipient_code,
        reference,
        reason: "ChopBox payout",
        currency: "GHS",
      }),
      signal: AbortSignal.timeout(20000),
    });
    const body = await response.json();

    if (response.ok && body?.status === true) {
      return { outcome: "accepted", status: String(body?.data?.status ?? ""), message: "" };
    }

    const refused = response.status >= 400 && response.status < 500;
    return { outcome: refused ? "refused" : "unclear", status: "", message: String(body?.message ?? `HTTP ${response.status}`) };
  } catch (error) {
    return { outcome: "unclear", status: "", message: error instanceof Error ? error.message : "No response" };
  }
}

export async function verifyTransfer(reference: string) {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transfer/verify/${encodeURIComponent(reference)}`, {
    headers: {
      Authorization: `Bearer ${getPaystackSecretKey()}`,
    },
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json();
  const message = String(body?.message ?? `HTTP ${response.status}`);

  if (response.ok && body?.status === true && body?.data?.status) {
    return {
      status: String(body.data.status).toLowerCase(),
      amountSubunit: Number(body.data.amount),
      message: String(body.data.reason_for_failure ?? body.data.status),
    };
  }

  // Only "transfer not found" means it was never sent. Bad keys and outages do not.
  if ([400, 404].includes(response.status) && /transfer.*not found|not found.*transfer/i.test(message)) {
    return { status: "not_found", amountSubunit: 0, message };
  }

  throw new Error(message);
}
