import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.order_id !== "string" || payload.order_id.trim() === "") {
    throw new Error("order_id is required");
  }

  if (payload.needs_attention != null && typeof payload.needs_attention !== "boolean") {
    throw new Error("needs_attention must be true or false");
  }

  if (payload.note != null && typeof payload.note !== "string") {
    throw new Error("note must be a string");
  }

  return {
    p_order_id: payload.order_id,
    p_needs_attention: payload.needs_attention ?? true,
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

    const result = await callBackendRpc("admin_flag_order_attention", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
