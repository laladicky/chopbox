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
