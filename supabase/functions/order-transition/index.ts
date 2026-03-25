import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { parseOrderTransitionPayload } from "../_shared/order-transition.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { sendPushNotification } from "../_shared/push.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parseOrderTransitionPayload(body);

    const result = await callBackendRpc("transition_order_status", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    if (payload.p_next_status === "ready_for_pickup") {
      try {
        await sendPushNotification(
          { role: "rider" },
          {
            title: "Order ready for pickup",
            body: "A ChopBox pickup is ready and available to claim.",
            url: "/rider",
            tag: `order-ready-${payload.p_order_id}`,
            data: {
              orderId: payload.p_order_id,
              category: "job",
            },
          },
        );
      } catch {
        // Push delivery is best-effort and should not block state transitions.
      }
    }

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
