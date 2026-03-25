import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser, requireVerifiedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { parsePlaceOrderPayload } from "../_shared/place-order.ts";
import { requireApprovedVendor } from "../_shared/approval.ts";
import { sendPushNotification } from "../_shared/push.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    requireVerifiedUser(user, "Please verify your email to place orders.");
    const body = await readJson<unknown>(request);
    const payload = parsePlaceOrderPayload(body);
    await requireApprovedVendor(payload.p_vendor_profile_id);

    const result = await callBackendRpc("place_order", {
      ...payload,
      p_student_profile_id: user.id,
    });

    try {
      await sendPushNotification(
        { profileIds: [payload.p_vendor_profile_id] },
        {
          title: "New order placed",
          body: "A student just placed a new ChopBox order for review.",
          url: "/vendor",
          tag: `order-${result.order_id}`,
          data: {
            orderId: result.order_id,
            category: "order",
          },
        },
      );
    } catch {
      // Push delivery is best-effort and should not block order placement.
    }

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
