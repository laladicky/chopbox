import { supabase } from "../lib/supabase.js";
import { validatePassword } from "../lib/passwords.js";
import { getAuthCallbackUrl, getResetPasswordUrl } from "../lib/appConfig.js";
import { CURRENT_TERMS_VERSION } from "../lib/terms.js";

const ADMIN_DELAY_THRESHOLDS_MINUTES = {
  placed: 15,
  accepted: 20,
  preparing: 30,
  ready_for_pickup: 20,
  rider_assigned: 20,
  picked_up: 45,
  in_transit: 45,
};

function adminOrderStatusTimestamp(order) {
  if (order.status === "placed") return order.placed_at;
  if (order.status === "accepted" || order.status === "preparing") return order.accepted_at ?? order.placed_at;
  if (order.status === "ready_for_pickup" || order.status === "rider_assigned") return order.ready_at ?? order.accepted_at ?? order.placed_at;
  if (order.status === "picked_up" || order.status === "in_transit") return order.picked_up_at ?? order.ready_at ?? order.accepted_at ?? order.placed_at;
  return order.placed_at;
}

export function isAdminDelayedOrder(order) {
  const threshold = ADMIN_DELAY_THRESHOLDS_MINUTES[order?.status];
  if (threshold == null) return false;

  const timestamp = adminOrderStatusTimestamp(order);
  const time = new Date(timestamp ?? 0).getTime();
  if (!time) return false;

  return ((Date.now() - time) / 60000) > threshold;
}

function averageMinutes(rows, getValue) {
  const values = rows.map(getValue).filter((value) => Number.isFinite(value) && value >= 0);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function mapOperationalSettings(rows) {
  const byKey = new Map((rows ?? []).map((row) => [row.setting_key, Number(row.value_integer ?? 0)]));

  return {
    max_orders_per_vendor: Number(byKey.get("max_orders_per_vendor") ?? 6),
    max_batch_size: Number(byKey.get("max_batch_size") ?? 2),
    rider_job_limit: Number(byKey.get("rider_job_limit") ?? 2),
  };
}

const ORDER_ISSUE_SELECT = `
  id,
  order_id,
  issue_type,
  description,
  status,
  reported_by_profile_id,
  vendor_profile_id,
  rider_profile_id,
  created_at,
  updated_at,
  resolved_at,
  resolution_note,
  admin_actor_profile_id,
  order:orders!order_issues_order_id_fkey (
    id,
    order_code,
    status,
    placed_at,
    student_username,
    vendor_profile_id,
    rider_profile_id,
    dropoff_location_name,
    dropoff_zone,
    dropoff_display_address
  )
`;

const MY_PROFILE_SELECT = "id, role, full_name, username, avatar_url, notification_preferences, phone, campus, hall_residence, business_name, business_description, vehicle_type, primary_campus_zone, onboarding_completed_at, terms_accepted_at, terms_version";
const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
const AVATAR_FILE_SIZE_LIMIT_BYTES = 5 * 1024 * 1024;
const MENU_ITEM_IMAGE_FILE_SIZE_LIMIT_BYTES = 5 * 1024 * 1024;
const DEFAULT_NOTIFICATION_PREFERENCES = {
  order_updates: true,
  offers_promotions: false,
  support_updates: true,
};
const REQUEST_TIMEOUT_MS = 15000;
const CONNECTION_ISSUE_MESSAGE = "Connection issue. Please try again.";

function normalizePhone(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function normalizeEmail(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized || null;
}

function normalizeUsername(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized || null;
}

function normalizeAvatarUrl(value) {
  const normalized = String(value ?? "").trim();
  return normalized || null;
}

function normalizeNotificationPreferences(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    order_updates: source.order_updates !== false,
    offers_promotions: Boolean(source.offers_promotions),
    support_updates: source.support_updates !== false,
  };
}

function isLikelyConnectionIssue(value) {
  const text = String(value ?? "").toLowerCase();
  return text.includes("failed to fetch")
    || text.includes("fetch failed")
    || text.includes("networkerror")
    || text.includes("network request failed")
    || text.includes("load failed")
    || text.includes("timed out")
    || text.includes("timeout")
    || text.includes("network error")
    || text.includes("connection issue");
}

async function withRequestTimeout(work, message = CONNECTION_ISSUE_MESSAGE, timeoutMs = REQUEST_TIMEOUT_MS) {
  let timeoutId;

  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise((_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(new Error(message));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      window.clearTimeout(timeoutId);
    }
  }
}

function validateUsername(value) {
  const normalized = normalizeUsername(value);

  if (!normalized) {
    throw new Error("Username is required.");
  }

  if (!USERNAME_PATTERN.test(normalized)) {
    throw new Error("Username can only use letters, numbers, and underscores, with 3 to 20 characters.");
  }

  return normalized;
}

function avatarExtension(file) {
  const fileName = String(file?.name ?? "").toLowerCase();
  if (fileName.endsWith(".png")) return "png";
  if (fileName.endsWith(".webp")) return "webp";
  if (fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) return "jpg";
  if (file?.type === "image/png") return "png";
  if (file?.type === "image/webp") return "webp";
  return "jpg";
}

function storageObjectPathFromPublicUrl(bucketId, publicUrl) {
  const normalizedUrl = String(publicUrl ?? "").trim();

  if (!normalizedUrl) {
    return null;
  }

  try {
    const parsed = new URL(normalizedUrl);
    const marker = `/storage/v1/object/public/${bucketId}/`;
    const markerIndex = parsed.pathname.indexOf(marker);

    if (markerIndex === -1) {
      return null;
    }

    return decodeURIComponent(parsed.pathname.slice(markerIndex + marker.length));
  } catch {
    return null;
  }
}

async function removeStorageObjectIfPresent(bucketId, publicUrl) {
  const objectPath = storageObjectPathFromPublicUrl(bucketId, publicUrl);

  if (!objectPath) {
    return;
  }

  const { error } = await supabase.storage
    .from(bucketId)
    .remove([objectPath]);

  if (error && !String(error.message ?? "").toLowerCase().includes("not found")) {
    throw new Error(error.message);
  }
}

function approvalStatusLabel(isApproved, rejectedAt) {
  if (isApproved) return "approved";
  if (rejectedAt) return "rejected";
  return "pending";
}

async function toErrorMessage(name, error, payload) {
  if (isLikelyConnectionIssue(error?.message)) {
    return CONNECTION_ISSUE_MESSAGE;
  }

  if (payload?.error) {
    return payload.error;
  }

  const response = error?.context;

  if (response && typeof response.clone === "function") {
    try {
      const body = await response.clone().json();
      if (body?.error) {
        return body.error;
      }
    } catch {
      // Ignore JSON parse failures and fall back below.
    }

    try {
      const text = await response.clone().text();
      if (text) {
        return text;
      }
    } catch {
      // Ignore text parse failures and fall back below.
    }
  }

  const fallback = error?.message ?? `Failed to call ${name}`;
  return isLikelyConnectionIssue(fallback) ? CONNECTION_ISSUE_MESSAGE : fallback;
}

async function requireCurrentUserId() {
  const { data, error } = await withRequestTimeout(
    () => supabase.auth.getUser(),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error || !data.user) {
    throw new Error("Authentication required");
  }

  return data.user.id;
}

async function invokeFunction(name, body) {
  const { data, error } = await withRequestTimeout(
    () => supabase.functions.invoke(name, { body }),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(await toErrorMessage(name, error, data));
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.data ?? data;
}

export async function signInWithPassword(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function signUp({ email, password, role, full_name, business_name, authRole = null }) {
  const nextPassword = validatePassword(password);
  const { data, error } = await supabase.auth.signUp({
    email,
    password: nextPassword,
    options: {
      data: {
        role,
        full_name,
        business_name,
      },
      emailRedirectTo: getAuthCallbackUrl(authRole ?? role),
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function signUpWithPassword(payload) {
  return signUp(payload);
}

export async function requestPasswordReset(email, { authRole = null } = {}) {
  const normalizedEmail = String(email ?? "").trim().toLowerCase();

  if (!normalizedEmail) {
    throw new Error("Email is required.");
  }

  const { data, error } = await withRequestTimeout(
    () => supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: getResetPasswordUrl(authRole),
    }),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function resendVerificationEmail(email, { authRole = null } = {}) {
  const normalizedEmail = String(email ?? "").trim().toLowerCase();

  if (!normalizedEmail) {
    throw new Error("Email is required.");
  }

  const { data, error } = await withRequestTimeout(
    () => supabase.auth.resend({
      type: "signup",
      email: normalizedEmail,
      options: {
        emailRedirectTo: getAuthCallbackUrl(authRole),
      },
    }),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function signOut() {
  const { error } = await withRequestTimeout(
    () => supabase.auth.signOut(),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function getSession() {
  const { data, error } = await withRequestTimeout(
    () => supabase.auth.getSession(),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(error.message);
  }

  return data.session;
}

export async function updateMyPassword(password) {
  const nextPassword = validatePassword(password);

  const { data, error } = await withRequestTimeout(
    () => supabase.auth.updateUser({
      password: nextPassword,
    }),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(error.message);
  }

  return data.user;
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
}

export async function getMyProfile() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("profiles")
      .select(MY_PROFILE_SELECT)
      .eq("id", userId)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    data.notification_preferences = normalizeNotificationPreferences(data.notification_preferences ?? DEFAULT_NOTIFICATION_PREFERENCES);

    if (data.role === "vendor") {
      const { data: vendorStatus, error: vendorError } = await supabase
        .from("vendors")
        .select("is_approved, is_open, approved_at, rejected_at, review_note, max_active_orders")
        .eq("profile_id", userId)
        .maybeSingle();

      if (vendorError) {
        throw new Error(vendorError.message);
      }

      return {
        ...data,
        vendor_record_exists: Boolean(vendorStatus),
        vendor_is_approved: Boolean(vendorStatus?.is_approved),
        vendor_is_open: vendorStatus?.is_open !== false,
        vendor_approved_at: vendorStatus?.approved_at ?? null,
        vendor_rejected_at: vendorStatus?.rejected_at ?? null,
        vendor_review_note: vendorStatus?.review_note ?? null,
        vendor_max_active_orders: Number(vendorStatus?.max_active_orders ?? 6),
        vendor_status: approvalStatusLabel(vendorStatus?.is_approved, vendorStatus?.rejected_at),
      };
    }

    if (data.role === "rider") {
      const { data: riderStatus, error: riderError } = await supabase
        .from("riders")
        .select("is_verified, is_online, verified_at, rejected_at, review_note, max_active_orders")
        .eq("profile_id", userId)
        .maybeSingle();

      if (riderError) {
        throw new Error(riderError.message);
      }

      return {
        ...data,
        rider_record_exists: Boolean(riderStatus),
        rider_is_verified: Boolean(riderStatus?.is_verified),
        rider_is_online: Boolean(riderStatus?.is_online),
        rider_verified_at: riderStatus?.verified_at ?? null,
        rider_rejected_at: riderStatus?.rejected_at ?? null,
        rider_review_note: riderStatus?.review_note ?? null,
        rider_max_active_orders: Number(riderStatus?.max_active_orders ?? 2),
        rider_status: approvalStatusLabel(riderStatus?.is_verified, riderStatus?.rejected_at),
      };
    }

    return data;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getVendorProfile() {
  const profile = await getMyProfile();

  if (profile.role !== "vendor") {
    throw new Error("Vendor profile required.");
  }

  return {
    id: profile.id,
    profile_id: profile.id,
    user_id: profile.id,
    role: profile.role,
    business_name: profile.business_name ?? profile.full_name,
    business_description: profile.business_description ?? null,
    logo_url: profile.avatar_url ?? null,
    avatar_url: profile.avatar_url ?? null,
    phone: profile.phone ?? null,
    campus: profile.campus ?? null,
    hall_residence: profile.hall_residence ?? null,
    vendor_record_exists: Boolean(profile.vendor_record_exists),
    is_approved: profile.vendor_is_approved,
    is_open: profile.vendor_is_open,
    approved_at: profile.vendor_approved_at,
    rejected_at: profile.vendor_rejected_at,
    review_note: profile.vendor_review_note,
    max_active_orders: profile.vendor_max_active_orders,
    status: profile.vendor_status,
  };
}

export async function completeOnboarding(values) {
  const userId = await requireCurrentUserId();
  const payload = {
    ...values,
    phone: normalizePhone(values.phone),
    username: normalizeUsername(values.username),
    avatar_url: normalizeAvatarUrl(values.avatar_url),
    updated_at: new Date().toISOString(),
    onboarding_completed_at: values.onboarding_completed_at ?? new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select(MY_PROFILE_SELECT)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function updateMyProfile(values) {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const payload = {
      updated_at: new Date().toISOString(),
    };

    if (Object.prototype.hasOwnProperty.call(values, "username")) {
      payload.username = validateUsername(values.username);
    }

    if (Object.prototype.hasOwnProperty.call(values, "avatar_url")) {
      payload.avatar_url = normalizeAvatarUrl(values.avatar_url);
    }

    if (Object.prototype.hasOwnProperty.call(values, "notification_preferences")) {
      payload.notification_preferences = normalizeNotificationPreferences(values.notification_preferences);
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", userId)
      .select(MY_PROFILE_SELECT)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    data.notification_preferences = normalizeNotificationPreferences(data.notification_preferences ?? DEFAULT_NOTIFICATION_PREFERENCES);

    return data;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function uploadMyAvatar(file) {
  const userId = await requireCurrentUserId();

  if (!file) {
    throw new Error("Choose an image to upload.");
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Profile photos must be JPG, PNG, or WebP.");
  }

  if (file.size > AVATAR_FILE_SIZE_LIMIT_BYTES) {
    throw new Error("Profile photos must be 5MB or smaller.");
  }

  const extension = avatarExtension(file);
  const filePath = `${userId}/avatar-${Date.now()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage
    .from("avatars")
    .getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error("Profile photo uploaded, but its public URL could not be created.");
  }

  return {
    path: filePath,
    publicUrl: data.publicUrl,
  };
}

export async function uploadVendorMenuItemImage(itemId, file, existingImageUrl = null) {
  const userId = await requireCurrentUserId();

  if (!itemId) {
    throw new Error("Choose a menu item before uploading an image.");
  }

  if (!file) {
    throw new Error("Choose an image to upload.");
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Menu item images must be JPG, PNG, or WebP.");
  }

  if (file.size > MENU_ITEM_IMAGE_FILE_SIZE_LIMIT_BYTES) {
    throw new Error("Menu item images must be 5MB or smaller.");
  }

  const extension = avatarExtension(file);
  const filePath = `${userId}/${itemId}/menu-item-${Date.now()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("menu-item-images")
    .upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage
    .from("menu-item-images")
    .getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error("Menu item image uploaded, but its public URL could not be created.");
  }

  if (existingImageUrl) {
    await removeStorageObjectIfPresent("menu-item-images", existingImageUrl);
  }

  return {
    path: filePath,
    publicUrl: data.publicUrl,
  };
}

export async function removeVendorMenuItemImage(publicUrl) {
  await removeStorageObjectIfPresent("menu-item-images", publicUrl);
}

export async function acceptCurrentTerms() {
  const userId = await requireCurrentUserId();
  const acceptedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      terms_accepted_at: acceptedAt,
      terms_version: CURRENT_TERMS_VERSION,
      updated_at: acceptedAt,
    })
    .eq("id", userId)
    .select(MY_PROFILE_SELECT)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getMyWallet() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("wallet_accounts")
      .select("id, available_balance_mc, reserved_balance_mc")
      .eq("profile_id", userId)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyTopupTransactions() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("payment_transactions")
      .select("id, wallet_account_id, external_reference, gross_amount_ghs, credits_issued_mc, status, metadata, created_at, completed_at, reversed_at")
      .eq("profile_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).filter((row) => row?.metadata?.manual_topup_request || row?.metadata?.paystack_topup);
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyOrders({ limit = 20 } = {}) {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const richSelect = `
      id,
      order_code,
      vendor_profile_id,
      rider_profile_id,
      rider_username,
      status,
      subtotal_mc,
      delivery_fee_mc,
      total_amount_mc,
      gross_order_amount,
      platform_fee_amount,
      vendor_net_amount,
      rider_earning_amount,
      delivery_location,
      dropoff_location_id,
      dropoff_location_code,
      dropoff_location_name,
      dropoff_lat,
      dropoff_lng,
      dropoff_zone,
      dropoff_room_note,
      dropoff_display_address,
      scheduled_for,
      placed_at,
      accepted_at,
      ready_at,
      picked_up_at,
      delivered_at,
      cancelled_at,
      rejected_at,
      created_at,
      delivery_pin:order_delivery_pins (pin),
      delivery_pin_expires_at,
      vendor_profile:profiles!orders_vendor_profile_id_fkey (
        id,
        full_name,
        username,
        business_name,
        business_description,
        campus,
        phone,
        avatar_url
      ),
      rider_profile:profiles!orders_rider_profile_id_fkey (
        id,
        full_name,
        username,
        phone,
        avatar_url
      ),
      order_items (
        id,
        menu_item_id,
        item_name,
        selected_addons,
        quantity,
        unit_price_mc,
        line_total_mc,
        menu_item:vendor_menu_items (
          id,
          name,
          description,
          image_url
        )
      )
    `;
    const fallbackSelect = `
      id,
      order_code,
      vendor_profile_id,
      rider_profile_id,
      rider_username,
      status,
      subtotal_mc,
      delivery_fee_mc,
      total_amount_mc,
      delivery_location,
      dropoff_location_id,
      dropoff_location_code,
      dropoff_location_name,
      dropoff_zone,
      dropoff_room_note,
      dropoff_display_address,
      placed_at,
      accepted_at,
      ready_at,
      picked_up_at,
      delivered_at,
      cancelled_at,
      rejected_at,
      created_at,
      delivery_pin:order_delivery_pins (pin),
      delivery_pin_expires_at,
      vendor_profile:profiles!orders_vendor_profile_id_fkey (
        id,
        full_name,
        username,
        business_name,
        campus,
        phone,
        avatar_url
      ),
      order_items (
        id,
        menu_item_id,
        item_name,
        selected_addons,
        quantity,
        unit_price_mc,
        line_total_mc
      )
    `;

    const runQuery = (select) => {
      let query = supabase
        .from("orders")
        .select(select)
        .eq("student_profile_id", userId)
        .order("created_at", { ascending: false });

      if (Number.isFinite(limit) && limit > 0) {
        query = query.limit(limit);
      }

      return query;
    };

    const { data, error } = await runQuery(richSelect);

    if (!error) {
      return data ?? [];
    }

    const { data: fallbackData, error: fallbackError } = await runQuery(fallbackSelect);

    if (fallbackError) {
      throw new Error(fallbackError.message);
    }

    return fallbackData ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getVendorOrders(vendorProfileId) {
  return withRequestTimeout(async () => {
    const normalizedVendorProfileId = String(vendorProfileId ?? "").trim();

    if (!normalizedVendorProfileId) {
      throw new Error("Vendor profile id is required.");
    }

    const activeStatusesToExclude = "(delivered,cancelled,rejected,refunded,delivery_failed)";
    const richSelect = `
      id,
      order_code,
      student_profile_id,
      vendor_profile_id,
      rider_profile_id,
      rider_username,
      student_username,
      status,
      subtotal_mc,
      delivery_fee_mc,
      total_amount_mc,
      delivery_location,
      dropoff_location_id,
      dropoff_location_code,
      dropoff_location_name,
      dropoff_lat,
      dropoff_lng,
      dropoff_zone,
      dropoff_room_note,
      dropoff_display_address,
      scheduled_for,
      placed_at,
      accepted_at,
      ready_at,
      picked_up_at,
      delivered_at,
      cancelled_at,
      rejected_at,
      created_at,
      updated_at,
      student_profile:profiles!orders_student_profile_id_fkey (
        id,
        full_name,
        username,
        phone,
        avatar_url,
        campus,
        hall_residence
      ),
      order_items (
        id,
        menu_item_id,
        item_name,
        selected_addons,
        quantity,
        unit_price_mc,
        line_total_mc,
        menu_item:vendor_menu_items (
          id,
          name,
          image_url
        )
      )
    `;
    const fallbackSelect = `
      id,
      order_code,
      student_profile_id,
      vendor_profile_id,
      rider_profile_id,
      rider_username,
      student_username,
      status,
      subtotal_mc,
      delivery_fee_mc,
      total_amount_mc,
      delivery_location,
      dropoff_location_id,
      dropoff_location_code,
      dropoff_location_name,
      dropoff_zone,
      dropoff_room_note,
      dropoff_display_address,
      scheduled_for,
      placed_at,
      accepted_at,
      ready_at,
      picked_up_at,
      delivered_at,
      cancelled_at,
      rejected_at,
      created_at,
      updated_at,
      order_items (
        id,
        menu_item_id,
        item_name,
        selected_addons,
        quantity,
        unit_price_mc,
        line_total_mc
      )
    `;

    const runQuery = (select) => supabase
      .from("orders")
      .select(select)
      .eq("vendor_profile_id", normalizedVendorProfileId)
      .not("status", "in", activeStatusesToExclude)
      .order("placed_at", { ascending: true });

    const { data, error } = await runQuery(richSelect);

    if (!error) {
      return data ?? [];
    }

    const { data: fallbackData, error: fallbackError } = await runQuery(fallbackSelect);

    if (fallbackError) {
      throw new Error(fallbackError.message);
    }

    return fallbackData ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyNotifications() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("notifications")
      .select("id, order_id, title, body, category, is_read, read_at, created_at")
      .eq("profile_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyPushDeviceToken(installScope) {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const normalizedScope = String(installScope ?? "").trim();

    if (!normalizedScope) {
      throw new Error("Install scope is required.");
    }

    const { data, error } = await supabase
      .from("push_device_tokens")
      .select("id, profile_id, role, install_scope, fcm_token, notifications_enabled, last_seen_at")
      .eq("profile_id", userId)
      .eq("install_scope", normalizedScope)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    return data ?? null;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function upsertPushDeviceToken({
  role,
  install_scope,
  fcm_token,
  notifications_enabled = true,
  user_agent = typeof navigator !== "undefined" ? navigator.userAgent : null,
}) {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const normalizedScope = String(install_scope ?? "").trim();
    const normalizedToken = String(fcm_token ?? "").trim();

    if (!role) {
      throw new Error("Role is required.");
    }

    if (!normalizedScope) {
      throw new Error("Install scope is required.");
    }

    if (!normalizedToken) {
      throw new Error("Push token is required.");
    }

    const payload = {
      profile_id: userId,
      role,
      install_scope: normalizedScope,
      fcm_token: normalizedToken,
      notifications_enabled: notifications_enabled !== false,
      user_agent: user_agent ? String(user_agent) : null,
      last_seen_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("push_device_tokens")
      .upsert(payload, { onConflict: "profile_id,install_scope" })
      .select("id, profile_id, role, install_scope, fcm_token, notifications_enabled, last_seen_at")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function removePushDeviceToken(installScope) {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const normalizedScope = String(installScope ?? "").trim();

    if (!normalizedScope) {
      throw new Error("Install scope is required.");
    }

    const { error } = await supabase
      .from("push_device_tokens")
      .delete()
      .eq("profile_id", userId)
      .eq("install_scope", normalizedScope);

    if (error) {
      throw new Error(error.message);
    }

    return true;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getVisibleOrderIssues() {
  return withRequestTimeout(async () => {
    const { data, error } = await supabase
      .from("order_issues")
      .select(ORDER_ISSUE_SELECT)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function markNotificationRead(notificationId) {
  const { data, error } = await supabase
    .from("notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq("id", notificationId)
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function markAllNotificationsRead() {
  const userId = await requireCurrentUserId();
  const { error } = await supabase
    .from("notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq("profile_id", userId)
    .eq("is_read", false);

  if (error) {
    throw new Error(error.message);
  }
}

export async function getOrdersForRole() {
  return withRequestTimeout(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select(`
      id,
      order_code,
      student_profile_id,
      vendor_profile_id,
      rider_profile_id,
      rider_username,
      status,
      subtotal_mc,
      delivery_fee_mc,
      total_amount_mc,
      gross_order_amount,
      platform_fee_amount,
      vendor_net_amount,
      rider_earning_amount,
      delivery_location,
      dropoff_location_id,
      dropoff_location_code,
      dropoff_location_name,
      dropoff_lat,
      dropoff_lng,
      dropoff_zone,
      dropoff_room_note,
      dropoff_display_address,
      student_username,
      scheduled_for,
      placed_at,
      accepted_at,
      ready_at,
      picked_up_at,
      delivered_at,
      cancelled_at,
      rejected_at,
      delivery_pin_expires_at,
      needs_admin_attention,
      admin_attention_note,
      admin_attention_flagged_at,
      vendor_profile:profiles!orders_vendor_profile_id_fkey (
        id,
        full_name,
        business_name,
        campus
      ),
      order_items (
        id,
        menu_item_id,
        item_name,
        quantity,
        unit_price_mc,
        line_total_mc
      )
      `)
      .order("placed_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyVendorEarnings() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("vendor_earnings")
      .select(`
        id,
        order_id,
        vendor_profile_id,
        net_amount_mc,
        settlement_status,
        available_at,
        settled_at,
        created_at,
        order:orders!vendor_earnings_order_id_fkey (
          id,
          order_code,
          total_amount_mc,
          gross_order_amount,
          platform_fee_amount,
          vendor_net_amount,
          delivered_at
        ),
        payout_request_items (
          id,
          payout_request_id
        )
      `)
      .eq("vendor_profile_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

async function getAdminAuditLogs() {
  const primaryResult = await supabase
    .from("admin_audit_logs")
    .select("id, actor_profile_id, action, target_table, target_id, created_at")
    .order("created_at", { ascending: false })
    .limit(15);

  if (!primaryResult.error) {
    return primaryResult;
  }

  if (!primaryResult.error.message.toLowerCase().includes("action")) {
    return primaryResult;
  }

  const fallbackResult = await supabase
    .from("admin_audit_logs")
    .select("id, actor_profile_id, action:action_type, target_table, target_id, created_at")
    .order("created_at", { ascending: false })
    .limit(15);

  return fallbackResult;
}

export async function getAdminOpsSnapshot() {
  return withRequestTimeout(async () => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setDate(endOfToday.getDate() + 1);
    const startOfTrendWindow = new Date(startOfToday);
    startOfTrendWindow.setDate(startOfTrendWindow.getDate() - 6);

    const [
      latestOrdersResult,
      operationalOrdersResult,
      completedPerformanceOrdersResult,
      todayOrdersResult,
      recentDeliveredOrdersResult,
      orderEventsResult,
      walletLedgerResult,
      paymentTransactionsResult,
      recentTopupsResult,
      walletAccountsResult,
      vendorEarningsResult,
      riderEarningsResult,
      payoutRequestsResult,
      adminAuditLogsResult,
      vendorProfilesResult,
      vendorStatusesResult,
      vendorApplicationsResult,
      riderProfilesResult,
      riderStatusesResult,
      orderIssuesResult,
      operationalSettingsResult,
    ] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_code, student_profile_id, vendor_profile_id, rider_profile_id, student_username, rider_username, status, total_amount_mc, delivery_location, dropoff_location_id, dropoff_location_code, dropoff_location_name, dropoff_lat, dropoff_lng, dropoff_zone, dropoff_room_note, dropoff_display_address, gross_order_amount, platform_fee_amount, vendor_net_amount, rider_earning_amount, rider_earning_status, settlement_locked, scheduled_for, placed_at, accepted_at, ready_at, picked_up_at, delivered_at, cancelled_at, rejected_at, needs_admin_attention, admin_attention_note, admin_attention_flagged_at")
      .order("placed_at", { ascending: false })
      .limit(200),
    supabase
      .from("orders")
      .select("id, vendor_profile_id, rider_profile_id, status, dropoff_zone, placed_at, accepted_at, ready_at, picked_up_at, delivered_at, needs_admin_attention")
      .not("status", "in", "(delivered,cancelled,rejected)")
      .order("placed_at", { ascending: false })
      .limit(200),
    supabase
      .from("orders")
      .select("id, placed_at, picked_up_at, delivered_at")
      .eq("status", "delivered")
      .order("delivered_at", { ascending: false })
      .limit(100),
    supabase
      .from("orders")
      .select("id, student_profile_id, status, total_amount_mc, platform_fee_amount, rider_earning_amount, placed_at, delivered_at")
      .gte("placed_at", startOfToday.toISOString())
      .lt("placed_at", endOfToday.toISOString())
      .order("placed_at", { ascending: false }),
    supabase
      .from("orders")
      .select("id, student_profile_id, total_amount_mc, platform_fee_amount, rider_earning_amount, delivered_at")
      .eq("status", "delivered")
      .gte("delivered_at", startOfTrendWindow.toISOString())
      .lt("delivered_at", endOfToday.toISOString())
      .order("delivered_at", { ascending: false }),
    supabase
      .from("order_events")
      .select("id, order_id, event_type, actor_profile_id, actor_role, from_status, to_status, created_at")
      .order("created_at", { ascending: false })
      .limit(15),
    supabase
      .from("wallet_ledger")
      .select("id, wallet_account_id, entry_type, order_id, amount_mc, available_delta_mc, reserved_delta_mc, created_at")
      .order("created_at", { ascending: false })
      .limit(15),
    supabase
      .from("payment_transactions")
      .select("id, profile_id, wallet_account_id, gross_amount_ghs, credits_issued_mc, status, metadata, created_at, completed_at")
      .contains("metadata", { manual_topup_request: true })
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("payment_transactions")
      .select("id, gross_amount_ghs, credits_issued_mc, status, created_at, completed_at, metadata")
      .contains("metadata", { manual_topup_request: true })
      .gte("created_at", startOfTrendWindow.toISOString())
      .lt("created_at", endOfToday.toISOString())
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("wallet_accounts")
      .select("id, available_balance_mc, reserved_balance_mc"),
    supabase
      .from("vendor_earnings")
      .select("id, order_id, vendor_profile_id, net_amount_mc, settlement_status, available_at, settled_at, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("rider_earnings")
      .select("id, order_id, rider_profile_id, net_amount_mc, settlement_status, available_at, settled_at, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("payout_requests")
      .select(`
        id,
        beneficiary_profile_id,
        beneficiary_role,
        request_type,
        status,
        total_amount_mc,
        requested_at,
        approved_at,
        rejected_at,
        paid_at,
        requested_note,
        admin_note,
        payout_reference,
        payout_request_items (
          id,
          amount_mc,
          vendor_earning_id,
          rider_earning_id
        )
      `)
      .order("requested_at", { ascending: false })
      .limit(20),
    getAdminAuditLogs(),
    supabase
      .from("profiles")
      .select("id, full_name, username, business_name, campus, phone, created_at")
      .eq("role", "vendor")
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("vendors")
      .select("profile_id, is_approved, is_open, approved_at, rejected_at, review_note, max_active_orders, updated_at")
      .order("updated_at", { ascending: false })
      .limit(25),
    supabase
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
        status,
        review_note,
        linked_profile_id,
        submitted_at,
        reviewed_at,
        approved_at,
        action_needed_at,
        rejected_at,
        created_at,
        updated_at
      `)
      .order("updated_at", { ascending: false })
      .limit(50),
    supabase
      .from("profiles")
      .select("id, full_name, username, campus, phone, created_at")
      .eq("role", "rider")
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("riders")
      .select("profile_id, is_verified, is_online, verified_at, rejected_at, review_note, max_active_orders, updated_at")
      .order("updated_at", { ascending: false })
      .limit(25),
    supabase
      .from("order_issues")
      .select(ORDER_ISSUE_SELECT)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("operational_settings")
      .select("setting_key, value_integer, updated_at, updated_by_profile_id")
      .order("setting_key", { ascending: true }),
    ]);

    const results = [
      latestOrdersResult,
      operationalOrdersResult,
      completedPerformanceOrdersResult,
      todayOrdersResult,
      recentDeliveredOrdersResult,
      orderEventsResult,
      walletLedgerResult,
      paymentTransactionsResult,
      recentTopupsResult,
      walletAccountsResult,
      vendorEarningsResult,
      riderEarningsResult,
      payoutRequestsResult,
      adminAuditLogsResult,
      vendorProfilesResult,
      vendorStatusesResult,
      vendorApplicationsResult,
      riderProfilesResult,
      riderStatusesResult,
      orderIssuesResult,
      operationalSettingsResult,
    ];

    for (const result of results) {
      if (result.error) {
        throw new Error(result.error.message);
      }
    }

    const vendorStatusById = new Map((vendorStatusesResult.data ?? []).map((row) => [row.profile_id, row]));
    const riderStatusById = new Map((riderStatusesResult.data ?? []).map((row) => [row.profile_id, row]));
    const operationalOrders = operationalOrdersResult.data ?? [];
    const activeIssueRows = (orderIssuesResult.data ?? []).filter((issue) => ["open", "in_review"].includes(issue.status));
    const activeIssueOrderIds = new Set(activeIssueRows.map((issue) => issue.order_id));
    const zoneRows = Array.from(
      operationalOrders.reduce((map, order) => {
        const zoneKey = order.dropoff_zone || "unassigned";
        const current = map.get(zoneKey) ?? {
          zone: zoneKey,
          orders: 0,
          delayed_orders: 0,
        };

        current.orders += 1;
        if (isAdminDelayedOrder(order)) {
          current.delayed_orders += 1;
        }

        map.set(zoneKey, current);
        return map;
      }, new Map()).values(),
    ).sort((left, right) => {
      if (right.orders !== left.orders) return right.orders - left.orders;
      return left.zone.localeCompare(right.zone);
    });
    const issueTypeRows = Array.from(
      activeIssueRows.reduce((map, issue) => {
        map.set(issue.issue_type, (map.get(issue.issue_type) ?? 0) + 1);
        return map;
      }, new Map()).entries(),
    ).map(([issue_type, count]) => ({ issue_type, count }))
      .sort((left, right) => right.count - left.count);
    const topVendorIssueRows = Array.from(
      activeIssueRows.reduce((map, issue) => {
        if (!issue.vendor_profile_id) return map;
        map.set(issue.vendor_profile_id, (map.get(issue.vendor_profile_id) ?? 0) + 1);
        return map;
      }, new Map()).entries(),
    ).map(([profile_id, issue_count]) => ({ profile_id, issue_count }))
      .sort((left, right) => right.issue_count - left.issue_count)
      .slice(0, 3);
    const topRiderIssueRows = Array.from(
      activeIssueRows.reduce((map, issue) => {
        if (!issue.rider_profile_id) return map;
        map.set(issue.rider_profile_id, (map.get(issue.rider_profile_id) ?? 0) + 1);
        return map;
      }, new Map()).entries(),
    ).map(([profile_id, issue_count]) => ({ profile_id, issue_count }))
      .sort((left, right) => right.issue_count - left.issue_count)
      .slice(0, 3);
    const activeVendorLoadById = operationalOrders.reduce((map, order) => {
      if (!order.vendor_profile_id || !["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned"].includes(order.status)) {
        return map;
      }

      map.set(order.vendor_profile_id, (map.get(order.vendor_profile_id) ?? 0) + 1);
      return map;
    }, new Map());
    const activeRiderLoadById = operationalOrders.reduce((map, order) => {
      if (!order.rider_profile_id || !["rider_assigned", "picked_up", "in_transit"].includes(order.status)) {
        return map;
      }

      map.set(order.rider_profile_id, (map.get(order.rider_profile_id) ?? 0) + 1);
      return map;
    }, new Map());
    const vendorApprovalRows = (vendorProfilesResult.data ?? []).map((row) => {
      const status = vendorStatusById.get(row.id);
      return {
        ...row,
        is_approved: Boolean(status?.is_approved),
        is_open: status?.is_open !== false,
        approved_at: status?.approved_at ?? null,
        rejected_at: status?.rejected_at ?? null,
        review_note: status?.review_note ?? null,
        max_active_orders: Number(status?.max_active_orders ?? 6),
        status: approvalStatusLabel(status?.is_approved, status?.rejected_at),
      };
    });
    const vendorApplicationRows = (vendorApplicationsResult.data ?? []).map((row) => ({
      ...row,
      linked_profile_id: row.linked_profile_id ?? null,
    }));
    const riderVerificationRows = (riderProfilesResult.data ?? []).map((row) => {
      const status = riderStatusById.get(row.id);
      return {
        ...row,
        is_verified: Boolean(status?.is_verified),
        is_online: Boolean(status?.is_online),
        verified_at: status?.verified_at ?? null,
        rejected_at: status?.rejected_at ?? null,
        review_note: status?.review_note ?? null,
        max_active_orders: Number(status?.max_active_orders ?? 2),
        status: approvalStatusLabel(status?.is_verified, status?.rejected_at),
      };
    });
    const operationalSettings = mapOperationalSettings(operationalSettingsResult.data ?? []);
    const todayOrders = todayOrdersResult.data ?? [];
    const todayDeliveredOrders = todayOrders.filter((order) => order.status === "delivered");
    const uniqueTodayStudents = new Set(todayOrders.map((order) => order.student_profile_id).filter(Boolean)).size;
    const totalPlatformFeesToday = todayOrders.reduce((sum, order) => sum + Number(order.platform_fee_amount ?? 0), 0);
    const riderCostToday = todayDeliveredOrders.reduce((sum, order) => sum + Number(order.rider_earning_amount ?? 0), 0);
    // Riders are paid from the student's delivery fee, not from the commission.
    const netMarginToday = todayDeliveredOrders.reduce((sum, order) => sum + Number(order.platform_fee_amount ?? 0), 0);
    const totalWalletAvailable = (walletAccountsResult.data ?? []).reduce((sum, row) => sum + Number(row.available_balance_mc ?? 0), 0);
    const totalWalletReserved = (walletAccountsResult.data ?? []).reduce((sum, row) => sum + Number(row.reserved_balance_mc ?? 0), 0);
    const trendKeys = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(startOfTrendWindow);
      day.setDate(startOfTrendWindow.getDate() + index);
      return day.toISOString().slice(0, 10);
    });
    const walletFlowByDate = new Map(
      trendKeys.map((key) => [key, {
        date: key,
        inflow_mc: 0,
        outflow_mc: 0,
      }]),
    );

    for (const row of recentTopupsResult.data ?? []) {
      if (row.status !== "succeeded") {
        continue;
      }

      const key = new Date(row.completed_at ?? row.created_at ?? 0).toISOString().slice(0, 10);
      const bucket = walletFlowByDate.get(key);
      if (!bucket) {
        continue;
      }

      bucket.inflow_mc += Number(row.credits_issued_mc ?? row.gross_amount_ghs ?? 0);
    }

    for (const row of recentDeliveredOrdersResult.data ?? []) {
      const key = new Date(row.delivered_at ?? 0).toISOString().slice(0, 10);
      const bucket = walletFlowByDate.get(key);
      if (!bucket) {
        continue;
      }

      bucket.outflow_mc += Number(row.total_amount_mc ?? 0);
    }
    const topStrip = {
      orders_today: todayOrders.length,
      active_orders: operationalOrders.length,
      completed_today: todayOrders.filter((order) => order.status === "delivered").length,
      ready_for_pickup: operationalOrders.filter((order) => order.status === "ready_for_pickup").length,
      delayed_orders: operationalOrders.filter((order) => isAdminDelayedOrder(order)).length,
      flagged_orders: activeIssueOrderIds.size,
      active_riders: riderVerificationRows.filter((row) => row.is_verified && row.is_online).length,
      riders_at_capacity: riderVerificationRows.filter((row) => (
        row.is_verified && (activeRiderLoadById.get(row.id) ?? 0) >= Number(row.max_active_orders ?? 2)
      )).length,
      vendors_at_capacity: vendorApprovalRows.filter((row) => (
        row.is_approved && (activeVendorLoadById.get(row.id) ?? 0) >= Number(row.max_active_orders ?? 6)
      )).length,
      transaction_value_today: todayOrders.reduce((sum, order) => sum + Number(order.total_amount_mc ?? 0), 0),
    };
    const performance = {
      avg_order_to_pickup_minutes: averageMinutes(completedPerformanceOrdersResult.data ?? [], (order) => {
        if (!order?.placed_at || !order?.picked_up_at) return null;
        return (new Date(order.picked_up_at).getTime() - new Date(order.placed_at).getTime()) / 60000;
      }),
      avg_pickup_to_delivery_minutes: averageMinutes(completedPerformanceOrdersResult.data ?? [], (order) => {
        if (!order?.picked_up_at || !order?.delivered_at) return null;
        return (new Date(order.delivered_at).getTime() - new Date(order.picked_up_at).getTime()) / 60000;
      }),
    };
    const finance = {
      total_platform_fees_today: totalPlatformFeesToday,
      average_order_value_today: todayOrders.length > 0 ? (topStrip.transaction_value_today / todayOrders.length) : 0,
      orders_per_user_today: uniqueTodayStudents > 0 ? (todayOrders.length / uniqueTodayStudents) : 0,
      rider_cost_today: riderCostToday,
      cost_per_delivery_today: todayDeliveredOrders.length > 0 ? (riderCostToday / todayDeliveredOrders.length) : 0,
      net_margin_today: netMarginToday,
      net_margin_per_order_today: todayDeliveredOrders.length > 0 ? (netMarginToday / todayDeliveredOrders.length) : 0,
    };
    const wallet = {
      total_available_balance: totalWalletAvailable,
      total_reserved_balance: totalWalletReserved,
      total_wallet_balance: totalWalletAvailable + totalWalletReserved,
      inflow_7d: Array.from(walletFlowByDate.values()).reduce((sum, row) => sum + row.inflow_mc, 0),
      outflow_7d: Array.from(walletFlowByDate.values()).reduce((sum, row) => sum + row.outflow_mc, 0),
      trend_7d: Array.from(walletFlowByDate.values()),
    };

    return {
      latestOrders: latestOrdersResult.data ?? [],
      operationalOrders,
      orderEvents: orderEventsResult.data ?? [],
      walletLedger: walletLedgerResult.data ?? [],
      walletAccounts: walletAccountsResult.data ?? [],
      manualTopupRequests: paymentTransactionsResult.data ?? [],
      vendorEarnings: vendorEarningsResult.data ?? [],
      riderEarnings: riderEarningsResult.data ?? [],
      payoutRequests: payoutRequestsResult.data ?? [],
      adminAuditLogs: adminAuditLogsResult.data ?? [],
      orderIssues: orderIssuesResult.data ?? [],
      metrics: {
        topStrip,
        zones: zoneRows,
        issues: {
          open_count: activeIssueRows.length,
          by_type: issueTypeRows,
          top_vendors: topVendorIssueRows,
          top_riders: topRiderIssueRows,
        },
        performance,
        finance,
        wallet,
      },
      operationalSettings,
      vendorApprovals: vendorApprovalRows,
      vendorApplications: vendorApplicationRows,
      riderVerifications: riderVerificationRows,
    };
  }, CONNECTION_ISSUE_MESSAGE, REQUEST_TIMEOUT_MS + 5000);
}

export async function getDirectoryOptions(directory) {
  return invokeFunction("directory-options", { directory });
}

function normalizeVendorApplicationPayload(values) {
  return {
    business_name: String(values?.business_name ?? "").trim(),
    contact_name: String(values?.contact_name ?? "").trim(),
    phone: normalizePhone(values?.phone),
    email: normalizeEmail(values?.email),
    campus: String(values?.campus ?? "").trim(),
    operating_area: String(values?.operating_area ?? "").trim(),
    cuisine_type: String(values?.cuisine_type ?? "").trim(),
    business_description: String(values?.business_description ?? "").trim(),
  };
}

export async function submitVendorApplication(values) {
  const payload = normalizeVendorApplicationPayload(values);

  if (!payload.business_name) throw new Error("Business name is required.");
  if (!payload.contact_name) throw new Error("Contact name is required.");
  if (!payload.phone) throw new Error("Phone is required.");
  if (!payload.email) throw new Error("Email is required.");
  if (!payload.campus) throw new Error("Campus is required.");
  if (!payload.cuisine_type) throw new Error("Cuisine type is required.");

  return invokeFunction("public-vendor-application-submit", payload);
}

export async function getVendorApplicationStatus(values) {
  const applicationCode = String(values?.application_code ?? "").trim().toUpperCase();
  const email = normalizeEmail(values?.email);

  if (!applicationCode) {
    throw new Error("Application code is required.");
  }

  if (!email) {
    throw new Error("Email is required.");
  }

  return invokeFunction("public-vendor-application-status", {
    application_code: applicationCode,
    email,
  });
}

export async function getDeliveryFeeMc() {
  return withRequestTimeout(async () => {
    const { data, error } = await supabase.rpc("get_delivery_fee_mc");

    if (error) {
      throw new Error(error.message);
    }

    return Number(data);
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getDropoffLocations() {
  return withRequestTimeout(async () => {
    const { data, error } = await supabase
      .from("dropoff_locations")
      .select("id, code, name, category, zone, lat, lng, sort_order, search_text")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

function normalizeMenuAddons(value) {
  const source = Array.isArray(value) ? value : [];

  return source
    .map((addon, index) => {
      const name = String(addon?.name ?? "").trim();
      const priceMc = Number(addon?.price_mc ?? addon?.price ?? 0);

      if (!name && (!Number.isFinite(priceMc) || priceMc <= 0)) {
        return null;
      }

      if (!name) {
        throw new Error("Each add-on needs a name.");
      }

      if (!Number.isFinite(priceMc) || priceMc < 0) {
        throw new Error("Add-on prices must be 0 MC or greater.");
      }

      return {
        id: String(addon?.id ?? `addon-${Date.now()}-${index}`),
        name,
        price_mc: priceMc,
      };
    })
    .filter(Boolean);
}

export async function getVendorMenuItems(vendorProfileId) {
  return withRequestTimeout(async () => {
    const normalizedVendorId = String(vendorProfileId ?? "").trim();

    if (!normalizedVendorId) {
      throw new Error("Vendor profile id is required.");
    }

    const { data, error } = await supabase
      .from("vendor_menu_items")
      .select("id, vendor_profile_id, name, description, price_mc, addons, image_url, is_active, created_at, updated_at")
      .eq("vendor_profile_id", normalizedVendorId)
      .order("name", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function createVendorMenuItem(payload) {
  const itemName = String(payload?.name ?? "").trim();
  const priceMc = Number(payload?.price_mc ?? payload?.price ?? 0);

  if (!payload?.vendor_profile_id) {
    throw new Error("Vendor profile id is required.");
  }

  if (!itemName) {
    throw new Error("Item name is required.");
  }

  if (!Number.isFinite(priceMc) || priceMc <= 0) {
    throw new Error("Price must be greater than 0 MC.");
  }

  const { data, error } = await supabase
    .from("vendor_menu_items")
    .insert({
      vendor_profile_id: payload.vendor_profile_id,
      name: itemName,
      description: String(payload.description ?? "").trim() || null,
      price_mc: priceMc,
      addons: normalizeMenuAddons(payload.addons),
      image_url: normalizeAvatarUrl(payload.image_url),
      is_active: payload.is_active !== false,
    })
    .select("id, vendor_profile_id, name, description, price_mc, addons, image_url, is_active, created_at, updated_at")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function updateVendorMenuItem(itemId, values) {
  const normalizedItemId = String(itemId ?? "").trim();
  const payload = {};

  if (!normalizedItemId) {
    throw new Error("Menu item id is required.");
  }

  if (Object.prototype.hasOwnProperty.call(values, "name")) {
    payload.name = String(values.name ?? "").trim();

    if (!payload.name) {
      throw new Error("Item name is required.");
    }
  }

  if (Object.prototype.hasOwnProperty.call(values, "description")) {
    payload.description = String(values.description ?? "").trim() || null;
  }

  if (Object.prototype.hasOwnProperty.call(values, "price_mc") || Object.prototype.hasOwnProperty.call(values, "price")) {
    const priceMc = Number(values.price_mc ?? values.price ?? 0);

    if (!Number.isFinite(priceMc) || priceMc <= 0) {
      throw new Error("Price must be greater than 0 MC.");
    }

    payload.price_mc = priceMc;
  }

  if (Object.prototype.hasOwnProperty.call(values, "image_url")) {
    payload.image_url = normalizeAvatarUrl(values.image_url);
  }

  if (Object.prototype.hasOwnProperty.call(values, "addons")) {
    payload.addons = normalizeMenuAddons(values.addons);
  }

  if (Object.prototype.hasOwnProperty.call(values, "is_active")) {
    payload.is_active = Boolean(values.is_active);
  }

  payload.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("vendor_menu_items")
    .update(payload)
    .eq("id", normalizedItemId)
    .select("id, vendor_profile_id, name, description, price_mc, addons, image_url, is_active, created_at, updated_at")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getVendorMenu(vendorProfileId) {
  return getVendorMenuItems(vendorProfileId);
}

export async function addMenuItem(itemData) {
  return createVendorMenuItem(itemData);
}

export async function updateMenuItem(itemId, itemData) {
  return updateVendorMenuItem(itemId, itemData);
}

export async function deleteMenuItem(itemId) {
  const normalizedItemId = String(itemId ?? "").trim();

  if (!normalizedItemId) {
    throw new Error("Menu item id is required.");
  }

  const { error } = await supabase
    .from("vendor_menu_items")
    .delete()
    .eq("id", normalizedItemId);

  if (!error) {
    return { id: normalizedItemId, deleted: true };
  }

  return updateVendorMenuItem(normalizedItemId, { is_active: false });
}

export async function uploadMenuImage(file) {
  const userId = await requireCurrentUserId();

  if (!file) {
    throw new Error("Choose an image to upload.");
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Menu item images must be JPG, PNG, or WebP.");
  }

  if (file.size > MENU_ITEM_IMAGE_FILE_SIZE_LIMIT_BYTES) {
    throw new Error("Menu item images must be 5MB or smaller.");
  }

  const extension = avatarExtension(file);
  const filePath = `${userId}/draft/menu-image-${Date.now()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("menu-item-images")
    .upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage
    .from("menu-item-images")
    .getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error("Menu item image uploaded, but its public URL could not be created.");
  }

  return {
    path: filePath,
    publicUrl: data.publicUrl,
  };
}

export async function getRiderAvailableJobs() {
  return invokeFunction("rider-available-jobs", {});
}

export async function getRiderProfile() {
  const profile = await getMyProfile();

  if (profile.role !== "rider") {
    throw new Error("Rider profile required.");
  }

  return {
    id: profile.id,
    profile_id: profile.id,
    role: profile.role,
    full_name: profile.full_name ?? null,
    username: profile.username ?? null,
    avatar_url: profile.avatar_url ?? null,
    phone: profile.phone ?? null,
    campus: profile.campus ?? null,
    primary_campus_zone: profile.primary_campus_zone ?? profile.campus ?? null,
    vehicle_type: profile.vehicle_type ?? null,
    onboarding_completed_at: profile.onboarding_completed_at ?? null,
    rider_record_exists: Boolean(profile.rider_record_exists),
    is_verified: Boolean(profile.rider_is_verified),
    is_online: Boolean(profile.rider_is_online),
    verified_at: profile.rider_verified_at,
    rejected_at: profile.rider_rejected_at,
    review_note: profile.rider_review_note,
    max_active_orders: profile.rider_max_active_orders,
    status: profile.rider_status,
  };
}

export async function completeRiderOnboarding(values) {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const vehicleType = String(values?.vehicle_type ?? "").trim();
    const primaryCampusZone = String(values?.primary_campus_zone ?? values?.campus ?? "").trim();
    const phone = normalizePhone(values?.phone);

    if (!phone) {
      throw new Error("Phone number is required.");
    }

    if (!["bicycle", "motorbike", "on_foot"].includes(vehicleType)) {
      throw new Error("Choose a valid vehicle type.");
    }

    if (!primaryCampusZone) {
      throw new Error("Primary campus zone is required.");
    }

    const now = new Date().toISOString();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .update({
        phone,
        campus: primaryCampusZone,
        primary_campus_zone: primaryCampusZone,
        vehicle_type: vehicleType,
        onboarding_completed_at: now,
        updated_at: now,
      })
      .eq("id", userId)
      .select(MY_PROFILE_SELECT)
      .single();

    if (profileError) {
      throw new Error(profileError.message);
    }

    const { data: riderRow, error: riderSelectError } = await supabase
      .from("riders")
      .select("profile_id")
      .eq("profile_id", userId)
      .maybeSingle();

    if (riderSelectError) {
      throw new Error(riderSelectError.message);
    }

    if (!riderRow) {
      const { error: riderInsertError } = await supabase
        .from("riders")
        .insert({
          profile_id: userId,
          is_verified: false,
          is_online: false,
          max_active_orders: 2,
        });

      if (riderInsertError) {
        throw new Error(riderInsertError.message);
      }
    }

    return profile;
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyRiderEarnings() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("rider_earnings")
      .select(`
        id,
        order_id,
        rider_profile_id,
        net_amount_mc,
        settlement_status,
        available_at,
        created_at,
        payout_request_items (
          id,
          payout_request_id,
          amount_mc
        )
      `)
      .eq("rider_profile_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function getMyPayoutRequests() {
  return withRequestTimeout(async () => {
    const userId = await requireCurrentUserId();
    const { data, error } = await supabase
      .from("payout_requests")
      .select("id, request_type, beneficiary_role, source, status, total_amount_mc, requested_at, approved_at, rejected_at, paid_at, payout_reference")
      .eq("beneficiary_profile_id", userId)
      .order("requested_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data ?? [];
  }, CONNECTION_ISSUE_MESSAGE);
}

export async function placeOrder(payload) {
  return invokeFunction("place-order", payload);
}

export async function transitionOrder(payload) {
  return invokeFunction("order-transition", payload);
}

export async function updateOrderStatus(orderId, newStatus) {
  const normalizedOrderId = String(orderId ?? "").trim();
  const normalizedStatus = String(newStatus ?? "").trim();
  const statusAliases = {
    pending: "placed",
    ready: "ready_for_pickup",
    completed: "delivered",
  };
  const nextStatus = statusAliases[normalizedStatus] ?? normalizedStatus;

  if (!normalizedOrderId) {
    throw new Error("Order id is required.");
  }

  if (!nextStatus) {
    throw new Error("Order status is required.");
  }

  if (nextStatus === "delivered") {
    throw new Error("Vendor KDS cannot complete delivery. Rider pickup and student delivery confirmation own that transition.");
  }

  return transitionOrder({
    order_id: normalizedOrderId,
    next_status: nextStatus,
    metadata: {
      source: "vendor_kds",
    },
  });
}

export async function cancelOrder(orderId, reason) {
  const normalizedOrderId = String(orderId ?? "").trim();
  const normalizedReason = String(reason ?? "").trim();

  if (!normalizedOrderId) {
    throw new Error("Order id is required.");
  }

  if (!normalizedReason) {
    throw new Error("Cancellation reason is required.");
  }

  return transitionOrder({
    order_id: normalizedOrderId,
    next_status: "cancelled",
    reason: normalizedReason,
    note: normalizedReason,
    metadata: {
      source: "vendor_kds_cancel",
      reason: normalizedReason,
    },
  });
}

export async function assignRider(payload) {
  return invokeFunction("assign-rider", payload);
}

export async function claimRiderJob(payload) {
  return invokeFunction("rider-claim-job", payload);
}

export async function confirmOrderPickup(payload) {
  return invokeFunction("confirm-order-pickup", payload);
}

export async function setRiderOnlineState(payload) {
  return invokeFunction("rider-set-online-state", payload);
}

export async function setVendorOpenState(payload) {
  return invokeFunction("vendor-set-open-state", payload);
}

export async function updateVendorState(isOpen) {
  return setVendorOpenState({ is_open: Boolean(isOpen) });
}

export async function setVendorCapacity(payload) {
  return invokeFunction("vendor-set-capacity", payload);
}

export async function updateVendorCapacity(newLimit) {
  const normalizedLimit = newLimit === "unlimited" || newLimit === null
    ? 25
    : Number(newLimit);

  if (!Number.isFinite(normalizedLimit) || normalizedLimit <= 0) {
    throw new Error("Order cap must be a positive number.");
  }

  return setVendorCapacity({ max_active_orders: normalizedLimit });
}

export async function confirmDelivery(payload) {
  return invokeFunction("confirm-delivery", payload);
}

export async function markOrderEarningsAvailable(payload) {
  return invokeFunction("earnings-mark-available", payload);
}

export async function requestRiderPayout(payload = {}) {
  return invokeFunction("rider-request-payout", payload);
}

export async function requestVendorPayout(payload = {}) {
  return invokeFunction("vendor-request-payout", payload);
}

export async function adminPayoutAction(action) {
  return invokeFunction("process-payouts", { action });
}

export async function adminApprovePayout(payload) {
  return invokeFunction("admin-approve-payout", payload);
}

export async function adminRejectPayout(payload) {
  return invokeFunction("admin-reject-payout", payload);
}

export async function adminMarkPayoutPaid(payload) {
  return invokeFunction("admin-mark-payout-paid", payload);
}

export async function approveManualTopup(payload) {
  return invokeFunction("admin-approve-manual-topup", payload);
}

export async function rejectManualTopup(payload) {
  return invokeFunction("admin-reject-manual-topup", payload);
}

export async function initializePaystackTopup(payload) {
  const { data, error } = await withRequestTimeout(
    () => supabase.functions.invoke("paystack-initialize-topup", {
      body: payload,
    }),
    CONNECTION_ISSUE_MESSAGE,
  );

  if (error) {
    throw new Error(await toErrorMessage("paystack-initialize-topup", error, data));
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.data ?? data;
}

export async function verifyPaystackTopup(payload) {
  return invokeFunction("paystack-verify-topup", payload);
}

export async function runSystemReconcile(payload = {}) {
  return invokeFunction("system-reconcile", payload);
}

export async function adminFlagOrderAttention(payload) {
  return invokeFunction("admin-flag-order-attention", payload);
}

export async function adminReleaseRiderClaim(payload) {
  return invokeFunction("admin-release-rider-claim", payload);
}

export async function adminCancelStuckOrder(payload) {
  return invokeFunction("admin-cancel-stuck-order", payload);
}

export async function adminOverrideOrderStatus(payload) {
  return invokeFunction("admin-override-order-status", payload);
}

export async function adminSetVendorApproval(payload) {
  return invokeFunction("admin-set-vendor-approval", payload);
}

export async function adminReviewVendorApplication(payload) {
  return invokeFunction("admin-review-vendor-application", payload);
}

export async function adminSetRiderVerification(payload) {
  return invokeFunction("admin-set-rider-verification", payload);
}

export async function adminSetVendorCapacity(payload) {
  return invokeFunction("admin-set-vendor-capacity", payload);
}

export async function adminSetRiderCapacity(payload) {
  return invokeFunction("admin-set-rider-capacity", payload);
}

export async function adminUpdateOperationalSettings(payload) {
  return invokeFunction("admin-update-operational-settings", payload);
}

export async function reportOrderIssue(payload) {
  return invokeFunction("report-order-issue", payload);
}

export async function adminUpdateOrderIssue(payload) {
  return invokeFunction("admin-update-order-issue", payload);
}
