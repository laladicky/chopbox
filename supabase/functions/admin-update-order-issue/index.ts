import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

const ISSUE_STATUSES = new Set(["open", "in_review", "resolved", "rejected"]);

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.issue_id !== "string" || payload.issue_id.trim() === "") {
    throw new Error("issue_id is required");
  }

  if (typeof payload.status !== "string" || !ISSUE_STATUSES.has(payload.status)) {
    throw new Error("status is invalid");
  }

  if (payload.resolution_note != null && typeof payload.resolution_note !== "string") {
    throw new Error("resolution_note must be a string");
  }

  return {
    p_issue_id: payload.issue_id,
    p_status: payload.status,
    p_resolution_note: payload.resolution_note ?? null,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);

    const result = await callBackendRpc("admin_update_order_issue", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
