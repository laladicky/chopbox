import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

const encoder = new TextEncoder();

function getPaystackSecretKey() {
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");

  if (!secretKey) {
    throw new Error("Missing PAYSTACK_SECRET_KEY");
  }

  return secretKey;
}

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;

  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }

  return mismatch === 0;
}

async function verifyPaystackSignature(rawBody: string, signature: string | null) {
  if (!signature) {
    throw new Error("Missing x-paystack-signature header");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getPaystackSecretKey()),
    {
      name: "HMAC",
      hash: "SHA-512",
    },
    false,
    ["sign"],
  );

  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody));
  const expectedSignature = toHex(digest);

  if (!timingSafeEqual(expectedSignature, signature.toLowerCase())) {
    throw new Error("Invalid Paystack webhook signature");
  }
}

async function resolveWebhookActorProfileId() {
  const configuredActor = Deno.env.get("PAYSTACK_WEBHOOK_ADMIN_PROFILE_ID")
    ?? Deno.env.get("PAYOUT_ADMIN_PROFILE_ID");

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
    throw new Error("No admin profile found for Paystack webhook settlement");
  }

  return data.id;
}

async function markPayoutPaid(reference: string, transferData: Record<string, unknown>) {
  const supabase = createServiceRoleClient();
  const actorProfileId = await resolveWebhookActorProfileId();

  const { data: payout, error: payoutError } = await supabase
    .from("payout_requests")
    .select("id, status")
    .eq("payout_reference", reference)
    .single();

  if (payoutError || !payout) {
    throw new Error(payoutError?.message ?? `Payout request not found for reference ${reference}`);
  }

  if (payout.status === "paid") {
    return {
      payout_request_id: payout.id,
      status: "already_paid",
    };
  }

  const { data, error } = await supabase.rpc("admin_mark_payout_paid", {
    p_payout_request_id: payout.id,
    p_actor_profile_id: actorProfileId,
    p_payout_reference: reference,
    p_admin_note: `Paystack transfer.success received. Transfer id: ${String(transferData.id ?? "unknown")}`,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

async function markPayoutTransferFailed(reference: string, transferData: Record<string, unknown>) {
  const supabase = createServiceRoleClient();
  const failureReason = String(
    transferData.failures
      ?? transferData.failure_reason
      ?? transferData.reason
      ?? "Paystack transfer failed",
  );

  const { data, error } = await supabase
    .from("payout_requests")
    .update({
      admin_note: `Paystack transfer.failed received: ${failureReason}`,
    })
    .eq("payout_reference", reference)
    .eq("status", "approved")
    .select("id, status")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? {
    status: "no_matching_approved_payout",
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-paystack-signature",
      },
    });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const rawBody = await request.text();
    await verifyPaystackSignature(rawBody, request.headers.get("x-paystack-signature"));

    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: Record<string, unknown>;
    };
    const eventName = event.event ?? "";
    const transferData = event.data ?? {};

    if (eventName !== "transfer.success" && eventName !== "transfer.failed") {
      return jsonResponse({
        data: {
          ignored: true,
          event: eventName,
        },
      });
    }

    const reference = String(transferData.reference ?? "").trim();

    if (!reference) {
      throw new Error("Paystack webhook transfer reference is missing");
    }

    if (eventName === "transfer.success") {
      const result = await markPayoutPaid(reference, transferData);
      return jsonResponse({ data: result });
    }

    if (eventName === "transfer.failed") {
      const result = await markPayoutTransferFailed(reference, transferData);
      return jsonResponse({ data: result });
    }
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
