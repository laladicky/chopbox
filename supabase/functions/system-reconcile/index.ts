import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

const STUCK_READY_MINUTES = 45;
const ABANDONED_PAYSTACK_MINUTES = 30;

function minutesAgoIso(minutes: number) {
  return new Date(Date.now() - (minutes * 60 * 1000)).toISOString();
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    await requireAuthenticatedUser(request);
    const supabase = createServiceRoleClient();
    const nowIso = new Date().toISOString();

    const { data: staleOrders, error: staleOrdersError } = await supabase
      .from("orders")
      .select("id, student_profile_id, status, rider_profile_id, needs_admin_attention, admin_attention_note, ready_at")
      .in("status", ["ready_for_pickup", "rider_assigned"])
      .lt("ready_at", minutesAgoIso(STUCK_READY_MINUTES));

    if (staleOrdersError) {
      throw new Error(staleOrdersError.message);
    }

    let flaggedOrders = 0;
    let releasedClaims = 0;

    for (const order of staleOrders ?? []) {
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
        const note = "No rider has accepted this order yet. It was flagged automatically for admin attention.";
        const { error: updateError } = await supabase
          .from("orders")
          .update({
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
            event_type: "attention_flagged",
            actor_profile_id: null,
            actor_role: null,
            from_status: order.status,
            to_status: order.status,
            metadata: {
              automatic_recovery: true,
              reason: "stuck_ready_for_pickup",
              threshold_minutes: STUCK_READY_MINUTES,
            },
          });

        if (eventError) {
          throw new Error(eventError.message);
        }

        const { error: notificationError } = await supabase.rpc("create_notification", {
          p_profile_id: order.student_profile_id,
          p_title: "Order issue update",
          p_body: `We're having trouble finding a rider for your order ${order.id}. Our team has been alerted.`,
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
