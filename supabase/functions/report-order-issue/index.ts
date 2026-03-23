import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

const ISSUE_TYPES = new Set(["wrong_item", "missing_item", "not_delivered", "poor_quality", "other"]);

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.order_id !== "string" || payload.order_id.trim() === "") {
    throw new Error("order_id is required");
  }

  if (typeof payload.issue_type !== "string" || !ISSUE_TYPES.has(payload.issue_type)) {
    throw new Error("issue_type is invalid");
  }

  if (payload.description != null && typeof payload.description !== "string") {
    throw new Error("description must be a string");
  }

  return {
    p_order_id: payload.order_id,
    p_issue_type: payload.issue_type,
    p_description: payload.description ?? null,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);

    const result = await callBackendRpc("report_order_issue", {
      ...payload,
      p_reported_by_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});

