import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.rider_profile_id !== "string" || payload.rider_profile_id.trim() === "") {
    throw new Error("rider_profile_id is required");
  }

  if (typeof payload.is_verified !== "boolean") {
    throw new Error("is_verified must be true or false");
  }

  if (payload.note != null && typeof payload.note !== "string") {
    throw new Error("note must be a string");
  }

  return {
    p_rider_profile_id: payload.rider_profile_id,
    p_is_verified: payload.is_verified,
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

    const result = await callBackendRpc("admin_set_rider_verification", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
