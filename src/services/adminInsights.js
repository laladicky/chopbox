// Read-only queries behind the admin Insights page.
import { supabase } from "../lib/supabase.js";
import { fetchAll } from "./adminOverview.js";

// Room notes, free-text addresses and student names are deliberately not requested.
const INSIGHT_ORDER_FIELDS =
  "id, status, placed_at, student_profile_id, vendor_profile_id, rider_profile_id, platform_fee_amount, vendor_net_amount, dropoff_location_name, dropoff_zone";

export async function getInsightData({ start, end }) {
  const [orders, profiles] = await Promise.all([
    fetchAll("orders", () => {
      let query = supabase.from("orders").select(INSIGHT_ORDER_FIELDS);
      if (start) query = query.gte("placed_at", start);
      if (end) query = query.lt("placed_at", end);
      return query.order("id");
    }),
    fetchAll("vendor and rider names", () =>
      supabase.from("profiles").select("id, business_name, full_name").in("role", ["vendor", "rider"]).order("id"),
    ),
  ]);

  return { orders, names: new Map(profiles.map((row) => [row.id, row.business_name || row.full_name])) };
}
