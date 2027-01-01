// The lists behind the dashboard counts: stuck orders, open complaints and failed top-ups.
import { supabase } from "../lib/supabase.js";
import { FINISHED_EXCEPT_FAILED, OPEN_ISSUE_STATUSES, fetchAll, isStuckOrder } from "./adminOverview.js";
import { adminCancelStuckOrder, adminOverrideOrderStatus } from "./api.js";

const PERSON = "id, full_name, business_name, username, phone";

export async function getStuckOrders() {
  const orders = await fetchAll("stuck orders", () =>
    supabase
      .from("orders")
      .select(`id, order_code, status, total_amount_mc, scheduled_for, placed_at, accepted_at, ready_at, picked_up_at,
        dropoff_location_name, needs_admin_attention, admin_attention_note,
        student:profiles!orders_student_profile_id_fkey(${PERSON}),
        vendor:profiles!orders_vendor_profile_id_fkey(${PERSON}),
        rider:profiles!orders_rider_profile_id_fkey(${PERSON})`)
      .not("status", "in", `(${FINISHED_EXCEPT_FAILED.join(",")})`)
      .order("placed_at")
      .order("id"),
  );
  return orders.filter(isStuckOrder);
}

// The steps that lead to a failed delivery, which an order past pickup needs before it can be cancelled and refunded.
const STEPS_TO_FAILED = { picked_up: ["in_transit", "delivery_failed"], in_transit: ["delivery_failed"] };

export async function cancelAndRefundOrder(order, note) {
  let isChanged = false;
  try {
    for (const nextStatus of STEPS_TO_FAILED[order.status] ?? []) {
      await adminOverrideOrderStatus({ order_id: order.id, next_status: nextStatus, note, reason: "admin_manual_intervention" });
      isChanged = true;
    }
    await adminCancelStuckOrder({ order_id: order.id, note });
  } catch (error) {
    if (!isChanged) throw error;
    throw new Error(`The order moved on, but the refund didn't go through. Go back and cancel the order again. (${error.message})`);
  }
}

export function getOpenComplaints() {
  return fetchAll("open complaints", () =>
    supabase
      .from("order_issues")
      .select(`id, issue_type, description, status, created_at, resolution_note,
        reporter:profiles!order_issues_reported_by_profile_id_fkey(${PERSON}),
        vendor:profiles!order_issues_vendor_profile_id_fkey(${PERSON}),
        rider:profiles!order_issues_rider_profile_id_fkey(${PERSON}),
        order:orders!order_issues_order_id_fkey(order_code, status, total_amount_mc)`)
      .in("status", OPEN_ISSUE_STATUSES)
      .order("created_at")
      .order("id"),
  );
}

export function getFailedTopups() {
  return fetchAll("failed top-ups", () =>
    supabase
      .from("payment_transactions")
      .select(`id, external_reference, gross_amount_ghs, metadata, created_at, person:profiles!payment_transactions_profile_id_fkey(${PERSON})`)
      .eq("status", "failed")
      .order("created_at", { ascending: false })
      .order("id"),
  );
}
