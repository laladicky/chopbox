import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.payment_transaction_id !== "string" || payload.payment_transaction_id.trim() === "") {
    throw new Error("payment_transaction_id is required");
  }

  if (payload.admin_note != null && typeof payload.admin_note !== "string") {
    throw new Error("admin_note must be a string");
  }

  return {
    p_payment_transaction_id: payload.payment_transaction_id,
    p_admin_note: payload.admin_note ?? null,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);

    const result = await callBackendRpc("admin_approve_manual_topup_request", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
