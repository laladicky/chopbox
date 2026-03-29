import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

const ALLOWED_STATUSES = new Set(["approved", "action_needed", "rejected"]);

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.application_id !== "string" || payload.application_id.trim() === "") {
    throw new Error("application_id is required");
  }

  if (typeof payload.status !== "string" || !ALLOWED_STATUSES.has(payload.status)) {
    throw new Error("status must be approved, action_needed, or rejected");
  }

  if (payload.note != null && typeof payload.note !== "string") {
    throw new Error("note must be a string");
  }

  return {
    p_application_id: payload.application_id,
    p_status: payload.status,
    p_note: payload.note ?? null,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const payload = parsePayload(await readJson<unknown>(request));
    const result = await callBackendRpc("admin_review_vendor_application", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
