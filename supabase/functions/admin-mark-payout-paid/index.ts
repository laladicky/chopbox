import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { parseAdminPayoutPayload } from "../_shared/payouts.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parseAdminPayoutPayload(body);

    const result = await callBackendRpc("admin_mark_payout_paid", {
      p_payout_request_id: payload.p_payout_request_id,
      p_actor_profile_id: user.id,
      p_payout_reference: payload.p_payout_reference ?? null,
      p_admin_note: payload.p_admin_note,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
