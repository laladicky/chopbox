import { supabase } from "../lib/supabase.js";
import { fetchAll } from "./adminOverview.js";

function check(error, fallback) {
  if (error) throw new Error(error.message || fallback);
}

// The signed-in vendor's or rider's own payout number.
export async function getMyPayoutNumber() {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  check(authError, "Please sign in again.");
  const { data, error } = await supabase.from("profiles").select("momo_network, momo_number").eq("id", auth.user.id).single();
  check(error, "Unable to load your payout number.");
  return data;
}

export async function saveMyPayoutNumber(network, number) {
  const { data, error } = await supabase.rpc("update_payout_destination", { p_momo_network: network, p_momo_number: number });
  check(error, "Unable to save your payout number.");
  return data;
}

const COLUMNS = `id, beneficiary_role, status, source, hold_reasons, transfer_status, total_amount_mc, requested_at, paid_at, payout_reference, admin_note,
  person:profiles!payout_requests_beneficiary_profile_id_fkey(full_name, business_name, momo_network, momo_number)`;

export async function getAdminPayouts() {
  const [open, recent] = await Promise.all([
    fetchAll("open payouts", () =>
      supabase.from("payout_requests").select(COLUMNS).in("status", ["requested", "approved"]).order("requested_at").order("id"),
    ),
    supabase.from("payout_requests").select(COLUMNS).eq("status", "paid").order("paid_at", { ascending: false }).limit(20),
  ]);
  check(recent.error, "Unable to load paid payouts.");
  return { open, recent: recent.data ?? [] };
}
