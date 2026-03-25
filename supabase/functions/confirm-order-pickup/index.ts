import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { parsePickupConfirmationPayload } from "../_shared/order-transition.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { getOrderPushContext, sendPushNotification } from "../_shared/push.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePickupConfirmationPayload(body);

    const result = await callBackendRpc("confirm_order_pickup_with_code", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    try {
      const order = await getOrderPushContext(payload.p_order_id);

      await sendPushNotification(
        { profileIds: [order.student_profile_id] },
        {
          title: "Order on the way",
          body: "Your order has been picked up and is now on the way.",
          url: "/student",
          tag: `order-picked-up-${payload.p_order_id}`,
          data: {
            orderId: payload.p_order_id,
            category: "order",
          },
        },
      );
    } catch {
      // Push delivery is best-effort and should not block pickup confirmation.
    }

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
