import { createServiceRoleClient } from "./service-role.ts";

export async function requireApprovedVendor(profileId: string) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("vendors")
    .select("profile_id, is_approved, rejected_at, review_note")
    .eq("profile_id", profileId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Vendor record not found");
  }

  if (!data.is_approved) {
    throw new Error(
      data.rejected_at
        ? "This vendor is not approved to receive orders."
        : "This vendor is still pending approval.",
    );
  }

  return data;
}

export async function getRiderVerification(profileId: string) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("riders")
    .select("profile_id, is_verified, is_online, rejected_at, review_note")
    .eq("profile_id", profileId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Rider record not found");
  }

  return data;
}

export async function requireVerifiedRider(profileId: string) {
  const data = await getRiderVerification(profileId);

  if (!data.is_verified) {
    throw new Error(
      data.rejected_at
        ? "Your rider verification was rejected."
        : "Your rider verification is still pending.",
    );
  }

  return data;
}

export async function requireAvailableRider(profileId: string) {
  const data = await requireVerifiedRider(profileId);

  if (!data.is_online) {
    throw new Error("Go online before claiming jobs.");
  }

  return data;
}
