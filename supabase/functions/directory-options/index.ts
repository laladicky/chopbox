import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

function requireDirectory(value: unknown): "vendors" | "riders" {
  if (value !== "vendors" && value !== "riders") {
    throw new Error("directory must be vendors or riders");
  }

  return value;
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<Record<string, unknown>>(request);
    const directory = requireDirectory(body.directory);
    const supabase = createServiceRoleClient();

    const { data: actorProfile, error: actorError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .single();

    if (actorError || !actorProfile) {
      throw new Error("Authenticated profile not found");
    }

    if (
      directory === "vendors"
      && actorProfile.role !== "student"
      && actorProfile.role !== "admin"
    ) {
      throw new Error("Only students or admins can load vendors");
    }

    if (
      directory === "riders"
      && actorProfile.role !== "vendor"
      && actorProfile.role !== "admin"
    ) {
      throw new Error("Only vendors or admins can load riders");
    }

    const targetRole = directory === "vendors" ? "vendor" : "rider";
    const statusTable = directory === "vendors" ? "vendors" : "riders";
    const statusColumn = directory === "vendors" ? "is_approved" : "is_verified";
    const selectFields = directory === "vendors"
      ? `id, full_name, business_name, campus, role, ${statusTable}!inner(profile_id, is_approved, is_open)`
      : `id, full_name, campus, role, ${statusTable}!inner(profile_id, is_verified, is_online)`;

    let query = supabase
      .from("profiles")
      .select(selectFields)
      .eq("role", targetRole)
      .order("full_name", { ascending: true, nullsFirst: false });

    if (actorProfile.role !== "admin") {
      query = query.eq(`${statusTable}.${statusColumn}`, true);

      if (directory === "riders") {
        query = query.eq("riders.is_online", true);
      }
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return jsonResponse({
      data: (data ?? []).map((row) => ({
        id: row.id,
        full_name: row.full_name,
        business_name: "business_name" in row ? row.business_name : null,
        campus: "campus" in row ? row.campus : null,
        role: row.role,
        is_open: directory === "vendors" ? row.vendors?.is_open !== false : undefined,
      })),
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
