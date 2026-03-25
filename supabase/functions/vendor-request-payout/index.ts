import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser, requireVerifiedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { parseRequestPayoutPayload } from "../_shared/payouts.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    requireVerifiedUser(user, "Please verify your email before requesting a payout.");
    const body = await readJson<unknown>(request);
    const payload = parseRequestPayoutPayload(body);

    const result = await callBackendRpc("vendor_request_payout", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
