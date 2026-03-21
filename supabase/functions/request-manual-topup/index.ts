import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.amount_ghs !== "number" || !Number.isFinite(payload.amount_ghs) || payload.amount_ghs <= 0) {
    throw new Error("amount_ghs must be a positive number");
  }

  if (payload.note != null && typeof payload.note !== "string") {
    throw new Error("note must be a string");
  }

  return {
    p_amount_ghs: Math.round(payload.amount_ghs),
    p_note: payload.note ?? null,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);

    const result = await callBackendRpc("create_manual_topup_request", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
