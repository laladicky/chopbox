import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.vendor_profile_id !== "string" || payload.vendor_profile_id.trim() === "") {
    throw new Error("vendor_profile_id is required");
  }

  if (typeof payload.max_active_orders !== "number" || !Number.isInteger(payload.max_active_orders)) {
    throw new Error("max_active_orders must be an integer");
  }

  return {
    p_vendor_profile_id: payload.vendor_profile_id,
    p_max_active_orders: payload.max_active_orders,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);

    const result = await callBackendRpc("admin_set_vendor_capacity", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
