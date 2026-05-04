import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

const ALLOWED_CAPS = new Set([5, 6, 10, 15, 20, 25]);

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;
  const rawLimit = payload.max_active_orders;
  const nextLimit = typeof rawLimit === "number"
    ? rawLimit
    : Number(String(rawLimit ?? "").trim());

  if (!Number.isFinite(nextLimit) || !ALLOWED_CAPS.has(nextLimit)) {
    throw new Error("max_active_orders must be one of 5, 6, 10, 15, 20, or 25");
  }

  return {
    max_active_orders: nextLimit,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);
    const supabase = createServiceRoleClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(profileError.message);
    }

    if (!profile || profile.role !== "vendor") {
      throw new Error("Vendor access required");
    }

    const { data, error } = await supabase
      .from("vendors")
      .update(payload)
      .eq("profile_id", user.id)
      .select("profile_id, is_open, is_approved, max_active_orders")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return jsonResponse({ data });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
