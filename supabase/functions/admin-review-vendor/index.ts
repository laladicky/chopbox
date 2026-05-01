import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser, requireAdminUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";

const ALLOWED_STATUSES = new Set(["approved", "rejected"]);

type VendorApplication = {
  id: string;
  application_code: string | null;
  business_name: string;
  contact_name: string;
  phone: string;
  email: string;
  campus: string;
  operating_area: string | null;
  cuisine_type: string;
  business_description: string | null;
  status: string;
};

function getRequiredString(payload: Record<string, unknown>, keys: string[], label: string) {
  for (const key of keys) {
    const value = payload[key];

    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }

  throw new Error(`${label} is required`);
}

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;
  const applicationId = getRequiredString(payload, ["application_id", "applicationId"], "application_id");
  const status = getRequiredString(payload, ["status", "newStatus"], "status");

  if (!ALLOWED_STATUSES.has(status)) {
    throw new Error("status must be approved or rejected");
  }

  return {
    applicationId,
    status,
  };
}

function generateTemporaryPassword() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);

  return `${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}Aa1!`;
}

async function findExistingUserByEmail(supabase: ReturnType<typeof createServiceRoleClient>, email: string) {
  let page = 1;
  const perPage = 200;
  const normalizedEmail = email.toLowerCase();

  while (page <= 50) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new Error(error.message);
    }

    const existingUser = data.users.find((user) => user.email?.toLowerCase() === normalizedEmail);

    if (existingUser) {
      return existingUser;
    }

    if (data.users.length < perPage) {
      return null;
    }

    page += 1;
  }

  throw new Error("Unable to confirm whether a vendor account already exists for this email.");
}

async function provisionVendorUser(
  supabase: ReturnType<typeof createServiceRoleClient>,
  application: VendorApplication,
) {
  const email = application.email.trim().toLowerCase();
  const existingUser = await findExistingUserByEmail(supabase, email);

  if (existingUser) {
    const { data: existingProfile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", existingUser.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(profileError.message);
    }

    if (existingProfile && existingProfile.role !== "vendor") {
      throw new Error("An account already exists for this email with a non-vendor role.");
    }

    return existingUser;
  }

  const temporaryPassword = generateTemporaryPassword();
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: {
      role: "vendor",
      full_name: application.contact_name,
      business_name: application.business_name,
    },
  });

  if (error || !data.user) {
    throw new Error(error?.message ?? "Unable to provision vendor account.");
  }

  return data.user;
}

async function approveApplication(
  supabase: ReturnType<typeof createServiceRoleClient>,
  applicationId: string,
) {
  const { data: application, error: applicationError } = await supabase
    .from("vendor_applications")
    .select(`
      id,
      application_code,
      business_name,
      contact_name,
      phone,
      email,
      campus,
      operating_area,
      cuisine_type,
      business_description,
      status
    `)
    .eq("id", applicationId)
    .single();

  if (applicationError || !application) {
    throw new Error(applicationError?.message ?? "Vendor application not found.");
  }

  if (application.status === "approved") {
    return {
      application,
      vendorProfileId: null,
      alreadyApproved: true,
    };
  }

  const vendorUser = await provisionVendorUser(supabase, application);
  const now = new Date().toISOString();
  const reviewNote = `Approved from vendor application ${application.application_code ?? application.id}.`;

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({
      id: vendorUser.id,
      role: "vendor",
      full_name: application.contact_name,
      phone: application.phone,
      campus: application.campus,
      business_name: application.business_name,
      business_description: application.business_description,
      updated_at: now,
    }, {
      onConflict: "id",
    });

  if (profileError) {
    throw new Error(profileError.message);
  }

  const { error: vendorError } = await supabase
    .from("vendors")
    .upsert({
      profile_id: vendorUser.id,
      is_approved: true,
      approved_at: now,
      rejected_at: null,
      review_note: reviewNote,
      updated_at: now,
    }, {
      onConflict: "profile_id",
    });

  if (vendorError) {
    throw new Error(vendorError.message);
  }

  const { data: updatedApplication, error: updateError } = await supabase
    .from("vendor_applications")
    .update({
      status: "approved",
      review_note: reviewNote,
      linked_profile_id: vendorUser.id,
      reviewed_at: now,
      approved_at: now,
      action_needed_at: null,
      rejected_at: null,
      updated_at: now,
    })
    .eq("id", applicationId)
    .select("*")
    .single();

  if (updateError) {
    throw new Error(updateError.message);
  }

  return {
    application: updatedApplication,
    vendorProfileId: vendorUser.id,
    alreadyApproved: false,
  };
}

async function rejectApplication(
  supabase: ReturnType<typeof createServiceRoleClient>,
  applicationId: string,
) {
  const now = new Date().toISOString();
  const reviewNote = "Rejected via Admin Dashboard.";

  const { data, error } = await supabase
    .from("vendor_applications")
    .update({
      status: "rejected",
      review_note: reviewNote,
      reviewed_at: now,
      approved_at: null,
      action_needed_at: null,
      rejected_at: now,
      updated_at: now,
    })
    .eq("id", applicationId)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  if (data?.linked_profile_id) {
    const { error: vendorError } = await supabase
      .from("vendors")
      .update({
        is_approved: false,
        approved_at: null,
        rejected_at: now,
        review_note: reviewNote,
        updated_at: now,
      })
      .eq("profile_id", data.linked_profile_id);

    if (vendorError) {
      throw new Error(vendorError.message);
    }
  }

  return {
    application: data,
    vendorProfileId: data?.linked_profile_id ?? null,
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    await requireAdminUser(user);

    const { applicationId, status } = parsePayload(await readJson<unknown>(request));
    const supabase = createServiceRoleClient();
    const result = status === "approved"
      ? await approveApplication(supabase, applicationId)
      : await rejectApplication(supabase, applicationId);

    return jsonResponse({
      data: {
        status,
        ...result,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
