import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { requireAvailableRider } from "../_shared/approval.ts";

const BATCH_LIMIT = 2;
const BATCH_WINDOW_MS = 10 * 60 * 1000;
const ACTIVE_BATCH_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
const BATCH_COMPATIBLE_ACTIVE_STATUSES = new Set(["rider_assigned", "picked_up"]);

function batchReferenceTime(order: { ready_at?: string | null; placed_at?: string | null }) {
  const raw = order.ready_at ?? order.placed_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const supabase = createServiceRoleClient();
    const nowIso = new Date().toISOString();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .single();

    if (profileError) {
      throw new Error(profileError.message);
    }

    if (profile.role !== "rider") {
      throw new Error("Only riders can view available jobs");
    }

    await requireAvailableRider(user.id);

    const { data: activeOrders, error: activeOrdersError } = await supabase
      .from("orders")
      .select("id, order_code, vendor_profile_id, status, ready_at, placed_at")
      .eq("rider_profile_id", user.id)
      .in("status", [...ACTIVE_BATCH_STATUSES])
      .order("placed_at", { ascending: false });

    if (activeOrdersError) {
      throw new Error(activeOrdersError.message);
    }

    const riderActiveOrders = activeOrders ?? [];

    if (riderActiveOrders.length >= BATCH_LIMIT) {
      return jsonResponse({ data: [] });
    }

    let batchMode = "new_run";
    let anchorVendorId: string | null = null;
    let anchorOrderCode: string | null = null;
    let anchorTime: Date | null = null;

    if (riderActiveOrders.length === 1) {
      const activeOrder = riderActiveOrders[0];

      if (!BATCH_COMPATIBLE_ACTIVE_STATUSES.has(activeOrder.status)) {
        return jsonResponse({ data: [] });
      }

      anchorVendorId = activeOrder.vendor_profile_id;
      anchorOrderCode = activeOrder.order_code ?? null;
      anchorTime = batchReferenceTime(activeOrder);

      if (!anchorVendorId || !anchorTime) {
        return jsonResponse({ data: [] });
      }

      batchMode = "add_to_run";
    }

    if (riderActiveOrders.length > 1) {
      return jsonResponse({ data: [] });
    }

    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
        order_code,
        vendor_profile_id,
        delivery_location,
        dropoff_location_id,
        dropoff_location_code,
        dropoff_location_name,
        dropoff_zone,
        dropoff_room_note,
        dropoff_display_address,
        student_username,
        total_amount_mc,
        subtotal_mc,
        delivery_fee_mc,
        placed_at,
        ready_at,
        vendor_profile:profiles!orders_vendor_profile_id_fkey (
          id,
          full_name,
          business_name,
          campus
        ),
        order_items (
          id,
          item_name,
          quantity,
          unit_price_mc,
          line_total_mc
        )
      `)
      .eq("status", "ready_for_pickup")
      .is("rider_profile_id", null)
      .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
      .order("ready_at", { ascending: false })
      .limit(25);

    if (error) {
      throw new Error(error.message);
    }

    const visibleJobs = (data ?? [])
      .filter((order) => {
        if (batchMode !== "add_to_run") return true;
        if (order.vendor_profile_id !== anchorVendorId) return false;

        const candidateTime = batchReferenceTime(order);
        if (!candidateTime || !anchorTime) return false;

        return Math.abs(candidateTime.getTime() - anchorTime.getTime()) <= BATCH_WINDOW_MS;
      })
      .map((order) => ({
        ...order,
        batch_mode: batchMode,
        batch_window_minutes: 10,
        batch_limit: BATCH_LIMIT,
        batched_with_order_code: batchMode === "add_to_run" ? anchorOrderCode : null,
      }));

    return jsonResponse({ data: visibleJobs });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
