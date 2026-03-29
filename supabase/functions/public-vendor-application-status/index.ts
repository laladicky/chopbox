import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  if (typeof payload.application_code !== "string" || payload.application_code.trim() === "") {
    throw new Error("Application code is required");
  }

  if (typeof payload.email !== "string" || payload.email.trim() === "") {
    throw new Error("Email is required");
  }

  return {
    application_code: payload.application_code.trim().toUpperCase(),
    email: payload.email.trim().toLowerCase(),
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const payload = parsePayload(await readJson<unknown>(request));
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("vendor_applications")
      .select(`
        id,
        application_code,
        business_name,
        contact_name,
        email,
        campus,
        operating_area,
        cuisine_type,
        business_description,
        status,
        review_note,
        linked_profile_id,
        submitted_at,
        reviewed_at,
        approved_at,
        action_needed_at,
        rejected_at
      `)
      .eq("application_code", payload.application_code)
      .eq("email", payload.email)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data) {
      throw new Error("Application not found. Check the code and email you used when applying.");
    }

    return jsonResponse({ data });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
