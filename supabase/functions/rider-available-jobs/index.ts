import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { requireAvailableRider } from "../_shared/approval.ts";
import { distanceKm } from "../_shared/distance.ts";

const DEFAULT_BATCH_LIMIT = 2;
const BATCH_WINDOW_MS = 10 * 60 * 1000;
const ACTIVE_BATCH_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
const BATCH_COMPATIBLE_ACTIVE_STATUSES = new Set(["rider_assigned", "picked_up"]);

const ZONE_DISTANCES: Record<string, number> = {
  "old_site": 1.2,
  "new_site": 0.5,
  "amamoma": 2.1,
  "ayensu": 2.5,
  "kwaprow": 1.8,
  "school_bus_road": 3.0,
  "abura": 4.5,
};

function estimateDistance(zone: string | null | undefined) {
  if (!zone) return 1.5;
  return ZONE_DISTANCES[zone] || 1.5;
}

function batchReferenceTime(order: { ready_at?: string | null; placed_at?: string | null }) {
  const raw = order.ready_at ?? order.placed_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function batchWindowDeltaMinutes(
  candidate: { ready_at?: string | null; placed_at?: string | null },
  anchorTime: Date | null,
) {
  const candidateTime = batchReferenceTime(candidate);
  if (!candidateTime || !anchorTime) return null;

  return Math.round(Math.abs(candidateTime.getTime() - anchorTime.getTime()) / 60000);
}

function compareAvailableJobs(
  left: {
    priority_rank?: number | null;
    batch_window_delta_minutes?: number | null;
    ready_at?: string | null;
    placed_at?: string | null;
  },
  right: {
    priority_rank?: number | null;
    batch_window_delta_minutes?: number | null;
    ready_at?: string | null;
    placed_at?: string | null;
  },
) {
  const priorityDiff = Number(left.priority_rank ?? 1) - Number(right.priority_rank ?? 1);
  if (priorityDiff !== 0) return priorityDiff;

  const deltaDiff = Number(left.batch_window_delta_minutes ?? Number.MAX_SAFE_INTEGER)
    - Number(right.batch_window_delta_minutes ?? Number.MAX_SAFE_INTEGER);
  if (deltaDiff !== 0) return deltaDiff;

  const leftTime = batchReferenceTime(left)?.getTime() ?? 0;
  const rightTime = batchReferenceTime(right)?.getTime() ?? 0;
  return rightTime - leftTime;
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

    const { data: riderSettings, error: riderSettingsError } = await supabase
      .from("riders")
      .select("max_active_orders")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (riderSettingsError) {
      throw new Error(riderSettingsError.message);
    }

    const batchLimit = Number(riderSettings?.max_active_orders ?? DEFAULT_BATCH_LIMIT);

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

    if (riderActiveOrders.length >= batchLimit) {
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
        dropoff_lat,
        dropoff_lng,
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

    const vendorIds = [...new Set((data ?? []).map((order) => order.vendor_profile_id))];
    const { data: kitchens, error: kitchensError } = await supabase
      .from("vendors")
      .select("profile_id, lat, lng")
      .in("profile_id", vendorIds);

    // A missing location must never hide jobs, so fall back to the zone estimate.
    if (kitchensError) {
      console.error("Could not load kitchen locations", kitchensError.message);
    }

    const kitchenById = new Map((kitchens ?? []).map((kitchen) => [kitchen.profile_id, kitchen]));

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
        priority_rank: batchMode === "add_to_run" ? 0 : 1,
        batch_window_minutes: 10,
        batch_window_delta_minutes: batchMode === "add_to_run" ? batchWindowDeltaMinutes(order, anchorTime) : null,
        batch_limit: batchLimit,
        batched_with_order_code: batchMode === "add_to_run" ? anchorOrderCode : null,
        pickup_distance_km: 0.8,
        distance_km: distanceKm(
          kitchenById.get(order.vendor_profile_id),
          { lat: order.dropoff_lat, lng: order.dropoff_lng },
        ) ?? estimateDistance(order.dropoff_zone),
      }))
      .sort(compareAvailableJobs);

    return jsonResponse({ data: visibleJobs });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
