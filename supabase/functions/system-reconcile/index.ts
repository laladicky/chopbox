import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAdminUser, requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

const STUCK_READY_MINUTES = 45;
const ABANDONED_PAYSTACK_MINUTES = 30;
const STUCK_ORDER_THRESHOLDS_MINUTES: Record<string, number> = {
  placed: 20,
  accepted: 30,
  preparing: 40,
  ready_for_pickup: STUCK_READY_MINUTES,
  rider_assigned: STUCK_READY_MINUTES,
  picked_up: 45,
  in_transit: 50,
};

function minutesAgoIso(minutes: number) {
  return new Date(Date.now() - (minutes * 60 * 1000)).toISOString();
}

function orderStatusTimestamp(order: Record<string, string | null>) {
  if (order.status === "placed") return order.placed_at;
  if (order.status === "accepted" || order.status === "preparing") {
    return order.accepted_at ?? order.placed_at;
  }

  if (order.status === "ready_for_pickup" || order.status === "rider_assigned") {
    return order.ready_at ?? order.accepted_at ?? order.placed_at;
  }

  if (order.status === "picked_up" || order.status === "in_transit") {
    return order.picked_up_at ?? order.ready_at ?? order.accepted_at ?? order.placed_at;
  }

  return order.placed_at;
}

function buildAttentionDetails(order: { id: string; status: string; order_code: string | null }) {
  if (order.status === "placed") {
    return {
      reason: "waiting_for_vendor_too_long",
      note: "Vendor has not responded in time. Order was flagged automatically for admin attention.",
      notificationBody: `Your order ${order.order_code ?? order.id} is taking longer than expected for vendor confirmation. Our team has been alerted.`,
    };
  }

  if (order.status === "accepted") {
    return {
      reason: "accepted_without_progress",
      note: "Accepted order has not moved into preparation in time. Order was flagged automatically for admin attention.",
      notificationBody: `Your order ${order.order_code ?? order.id} is taking longer than expected after vendor acceptance. Our team has been alerted.`,
    };
  }

  if (order.status === "preparing") {
    return {
      reason: "preparing_too_long",
      note: "Meal has been preparing longer than expected. Order was flagged automatically for admin attention.",
      notificationBody: `Your order ${order.order_code ?? order.id} is taking longer than expected in the kitchen. Our team has been alerted.`,
    };
  }

  if (order.status === "picked_up") {
    return {
      reason: "delivery_not_started",
      note: "Pickup was confirmed but delivery has not started in time. Order was flagged automatically for admin attention.",
      notificationBody: `Your order ${order.order_code ?? order.id} was picked up but delivery has not started as expected. Our team has been alerted.`,
    };
  }

  if (order.status === "in_transit") {
    return {
      reason: "delivery_completion_delay",
      note: "Delivery has been in transit longer than expected. Order was flagged automatically for admin attention.",
      notificationBody: `Your order ${order.order_code ?? order.id} is taking longer than expected in transit. Our team has been alerted.`,
    };
  }

  return {
    reason: "stuck_ready_for_pickup",
    note: "No rider has accepted this order yet. It was flagged automatically for admin attention.",
    notificationBody: `We're having trouble finding a rider for your order ${order.order_code ?? order.id}. Our team has been alerted.`,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    await requireAdminUser(user);
    const supabase = createServiceRoleClient();
    const nowIso = new Date().toISOString();

    const { data: staleOrders, error: staleOrdersError } = await supabase
      .from("orders")
      .select("id, order_code, student_profile_id, status, rider_profile_id, needs_admin_attention, admin_attention_note, placed_at, accepted_at, ready_at, picked_up_at")
      .in("status", ["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned", "picked_up", "in_transit"]);

    if (staleOrdersError) {
      throw new Error(staleOrdersError.message);
    }

    let flaggedOrders = 0;
    let releasedClaims = 0;

    for (const order of staleOrders ?? []) {
      const thresholdMinutes = STUCK_ORDER_THRESHOLDS_MINUTES[order.status];
      const thresholdCutoff = thresholdMinutes ? minutesAgoIso(thresholdMinutes) : null;
      const orderTimestamp = orderStatusTimestamp(order);

      if (!thresholdMinutes || !thresholdCutoff || !orderTimestamp || orderTimestamp >= thresholdCutoff) {
        continue;
      }

      if (order.status === "rider_assigned" && order.rider_profile_id) {
        const note = "Rider assignment was released automatically after pickup delay.";
        const { error: updateError } = await supabase
          .from("orders")
          .update({
            rider_profile_id: null,
            status: "ready_for_pickup",
            needs_admin_attention: true,
            admin_attention_note: note,
            admin_attention_flagged_at: nowIso,
          })
          .eq("id", order.id);

        if (updateError) {
          throw new Error(updateError.message);
        }

        const { error: eventError } = await supabase
          .from("order_events")
          .insert({
            order_id: order.id,
            event_type: "rider_claim_released",
            actor_profile_id: null,
            actor_role: null,
            from_status: "rider_assigned",
            to_status: "ready_for_pickup",
            metadata: {
              automatic_recovery: true,
              reason: "stuck_rider_assignment",
              threshold_minutes: STUCK_READY_MINUTES,
            },
          });

        if (eventError) {
          throw new Error(eventError.message);
        }

        const { error: notificationError } = await supabase.rpc("create_notification", {
          p_profile_id: order.student_profile_id,
          p_title: "Order issue update",
          p_body: `We're having trouble finding a rider for your order ${order.id}. We're opening the job to other riders now.`,
          p_category: "order_issue",
          p_order_id: order.id,
        });

        if (notificationError) {
          throw new Error(notificationError.message);
        }

        releasedClaims += 1;
        continue;
      }

      if (!order.needs_admin_attention) {
        const details = buildAttentionDetails(order);
        const { error: updateError } = await supabase
          .from("orders")
          .update({
            needs_admin_attention: true,
            admin_attention_note: details.note,
            admin_attention_flagged_at: nowIso,
          })
          .eq("id", order.id);

        if (updateError) {
          throw new Error(updateError.message);
        }

        const { error: eventError } = await supabase
          .from("order_events")
          .insert({
            order_id: order.id,
            event_type: "attention_flagged",
            actor_profile_id: null,
            actor_role: null,
            from_status: order.status,
            to_status: order.status,
            metadata: {
              automatic_recovery: true,
              reason: details.reason,
              threshold_minutes: thresholdMinutes,
            },
          });

        if (eventError) {
          throw new Error(eventError.message);
        }

        const { error: notificationError } = await supabase.rpc("create_notification", {
          p_profile_id: order.student_profile_id,
          p_title: "Order issue update",
          p_body: details.notificationBody,
          p_category: "order_issue",
          p_order_id: order.id,
        });

        if (notificationError) {
          throw new Error(notificationError.message);
        }

        flaggedOrders += 1;
      }
    }

    const { data: abandonedPayments, error: abandonedPaymentsError } = await supabase
      .from("payment_transactions")
      .select("id, metadata")
      .eq("status", "pending")
      .contains("metadata", { paystack_topup: true })
      .lt("created_at", minutesAgoIso(ABANDONED_PAYSTACK_MINUTES));

    if (abandonedPaymentsError) {
      throw new Error(abandonedPaymentsError.message);
    }

    let expiredTopups = 0;

    for (const payment of abandonedPayments ?? []) {
      const { error: updateError } = await supabase
        .from("payment_transactions")
        .update({
          status: "failed",
          metadata: {
            ...(payment.metadata ?? {}),
            expired: true,
            expired_at: nowIso,
            expired_reason: "Checkout was not completed in time.",
          },
        })
        .eq("id", payment.id)
        .eq("status", "pending");

      if (updateError) {
        throw new Error(updateError.message);
      }

      expiredTopups += 1;
    }

    return jsonResponse({
      data: {
        flagged_orders: flaggedOrders,
        released_claims: releasedClaims,
        expired_topups: expiredTopups,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
