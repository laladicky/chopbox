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
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("role", targetRole)
      .order("full_name", { ascending: true, nullsFirst: false });

    if (error) {
      throw new Error(error.message);
    }

    return jsonResponse({ data: data ?? [] });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
