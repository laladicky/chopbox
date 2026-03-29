import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requiredText(payload: Record<string, unknown>, fieldName: string, label: string) {
  const value = payload[fieldName];

  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${label} is required`);
  }

  return value.trim();
}

function optionalText(payload: Record<string, unknown>, fieldName: string) {
  const value = payload[fieldName];

  if (value == null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error(`${fieldName} must be a string`);
  }

  const trimmed = value.trim();
  return trimmed || null;
}

function normalizePhone(value: string) {
  const digitsOnly = value.replace(/\D/g, "");
  return digitsOnly || value.trim();
}

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;
  const email = requiredText(payload, "email", "Email").toLowerCase();

  if (!EMAIL_PATTERN.test(email)) {
    throw new Error("Enter a valid email address");
  }

  return {
    business_name: requiredText(payload, "business_name", "Business name"),
    contact_name: requiredText(payload, "contact_name", "Contact name"),
    phone: normalizePhone(requiredText(payload, "phone", "Phone")),
    email,
    campus: requiredText(payload, "campus", "Campus"),
    operating_area: optionalText(payload, "operating_area"),
    cuisine_type: requiredText(payload, "cuisine_type", "Cuisine type"),
    business_description: optionalText(payload, "business_description"),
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
      .insert(payload)
      .select(`
        id,
        application_code,
        status,
        business_name,
        email,
        campus,
        cuisine_type,
        submitted_at
      `)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return jsonResponse({ data });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
