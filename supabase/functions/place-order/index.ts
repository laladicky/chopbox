import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { parsePlaceOrderPayload } from "../_shared/place-order.ts";
import { requireApprovedVendor } from "../_shared/approval.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePlaceOrderPayload(body);
    await requireApprovedVendor(payload.p_vendor_profile_id);

    const result = await callBackendRpc("place_order", {
      ...payload,
      p_student_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
