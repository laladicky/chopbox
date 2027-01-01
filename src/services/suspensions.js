import { supabase } from "../lib/supabase.js";

// Admin actions. The database checks the admin role, requires the reason and writes the audit log.
export async function suspendAccount(profileId, reason) {
  const { error } = await supabase.rpc("admin_suspend_account", { p_profile_id: profileId, p_reason: reason });
  if (error) throw new Error(error.message || "Unable to suspend this account.");
}

export async function liftSuspension(profileId, reason) {
  const { error } = await supabase.rpc("admin_lift_suspension", { p_profile_id: profileId, p_reason: reason });
  if (error) throw new Error(error.message || "Unable to lift this suspension.");
}

// The two lookups below only decide what looks greyed out. If one fails the app carries on,
// because the database itself refuses orders and jobs for suspended accounts.
export async function getSuspendedVendorIds() {
  const { data, error } = await supabase.rpc("get_suspended_vendor_ids");
  if (error) return new Set();
  return new Set(data ?? []);
}

export async function isMyAccountSuspended() {
  const { data, error } = await supabase.rpc("is_my_account_suspended");
  return !error && data === true;
}
