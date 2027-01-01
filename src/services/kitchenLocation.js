import { supabase } from "../lib/supabase.js";

function check(error, fallback) {
  if (error) throw new Error(error.message || fallback);
}

export async function getMyKitchenLocation() {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  check(authError, "Please sign in again.");
  const { data, error } = await supabase.from("vendors").select("lat, lng").eq("profile_id", auth.user.id).single();
  check(error, "Unable to load your kitchen location.");
  return data.lat == null ? null : { lat: Number(data.lat), lng: Number(data.lng) };
}

export async function saveMyKitchenLocation({ lat, lng }) {
  const { data, error } = await supabase.rpc("set_my_kitchen_location", { p_lat: lat, p_lng: lng });
  check(error, "Unable to save your kitchen location.");
  return { lat: Number(data.lat), lng: Number(data.lng) };
}

// Campus places that have a location, for kitchens that can't or don't want to share their phone's.
export async function getCampusPlaces() {
  const { data, error } = await supabase
    .from("dropoff_locations")
    .select("id, name, lat, lng")
    .eq("is_active", true)
    .not("lat", "is", null)
    .not("lng", "is", null)
    .order("name");
  check(error, "Unable to load campus places.");
  return (data ?? []).map((place) => ({ ...place, lat: Number(place.lat), lng: Number(place.lng) }));
}
