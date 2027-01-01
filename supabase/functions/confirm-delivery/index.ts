import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { parseDeliveryConfirmationPayload } from "../_shared/delivery-confirmation.ts";
import { getOrderPushContext, sendPushNotification } from "../_shared/push.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parseDeliveryConfirmationPayload(body);

    const result = await callBackendRpc("confirm_order_delivery_with_pin", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    // A wrong PIN is returned, not raised, so the database can keep the attempt count.
    if (result?.pin_rejected) {
      return jsonResponse({ error: result.message ?? "Delivery PIN is incorrect." }, 400);
    }

    try {
      const order = await getOrderPushContext(payload.p_order_id);

      await sendPushNotification(
        { profileIds: [order.student_profile_id] },
        {
          title: "Order delivered",
          body: "Meal delivered. You're all set.",
          url: "/student",
          tag: `order-delivered-${payload.p_order_id}`,
          data: {
            orderId: payload.p_order_id,
            category: "order",
          },
        },
      );
    } catch {
      // Push delivery is best-effort and should not block delivery confirmation.
    }

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
