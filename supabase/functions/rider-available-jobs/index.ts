import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { requireAvailableRider } from "../_shared/approval.ts";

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

    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
        vendor_profile_id,
        delivery_location,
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
        student_profile:profiles!orders_student_profile_id_fkey (
          id,
          full_name,
          username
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

    return jsonResponse({ data: data ?? [] });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
