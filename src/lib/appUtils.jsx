import React from "react";
import { GraduationCap, Store, Bike, Shield, RefreshCw } from 'lucide-react';
import { currentAppIcon512, currentAppRole, getAppRoleLabel, isRoleAppBuild } from "./appConfig.js";
import { buildCanonicalUrl } from "./site.js";

export const DEFAULT_DELIVERY_FEE_MC = 5;
export const ACTIVE_RIDER_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
export const RIDER_PAYOUT_MINIMUM_MC = 50;
export const SCHEDULE_ORDER_LEAD_TIME_MINUTES = 15;
export const ONBOARDING_COMPLETED_STORAGE_KEY = "onboarding_completed";
export const FIRST_ENTRY_FLOW_STORAGE_KEY = "has_seen_first_entry_flow";
export const LEGACY_MICRO_STORY_STORAGE_KEY = "chopbox.microStoryIntroSeen.v1";
export const PENDING_ORDER_REQUEST_STORAGE_KEY = "chopbox.pendingOrderRequest.v1";
export const PENDING_TOPUP_REQUEST_STORAGE_KEY = "chopbox.pendingTopupRequest.v1";
export const PENDING_ORDER_INTENT_TTL_MS = 10 * 60 * 1000;
export const PENDING_TOPUP_INTENT_TTL_MS = 30 * 60 * 1000;
export const SYSTEM_RECONCILE_COOLDOWN_MS = 60 * 1000;
export const EMPTY_VENDOR_MENU_FORM = {
  name: "",
  description: "",
  price_mc: "10.00",
  imageFile: null,
};
export function readMicroStoryIntroSeen() {
  try {
    return window.localStorage.getItem(ONBOARDING_COMPLETED_STORAGE_KEY) === "true"
      || window.localStorage.getItem(LEGACY_MICRO_STORY_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function readFirstEntryFlowFlags() {
  try {
    const raw = window.localStorage.getItem(FIRST_ENTRY_FLOW_STORAGE_KEY);

    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function hasSeenFirstEntryFlow(profileId) {
  if (!profileId) {
    return true;
  }

  const flags = readFirstEntryFlowFlags();
  return flags[profileId] === true;
}

export function markFirstEntryFlowSeen(profileId) {
  if (!profileId) {
    return;
  }

  try {
    const flags = readFirstEntryFlowFlags();
    window.localStorage.setItem(
      FIRST_ENTRY_FLOW_STORAGE_KEY,
      JSON.stringify({
        ...flags,
        [profileId]: true,
      }),
    );
  } catch {
    // Ignore storage failures and continue with the current session.
  }
}

export function roleTitle(role) {
  if (role === "student") return "Student";
  if (role === "vendor") return "Vendor";
  if (role === "rider") return "Rider";
  return "Admin";
}

export function roleIcon(role) {
  if (role === "student") return GraduationCap;
  if (role === "vendor") return Store;
  if (role === "rider") return Bike;
  return Shield;
}

export function profileDisplayName(profile) {
  return profile?.business_name || profile?.full_name || profile?.username || roleTitle(profile?.role);
}

export function getStudentOrderTotal(menuItems, cart, deliveryFeeMc) {
  const subtotalMc = menuItems.reduce((sum, item) => sum + (item.price_mc * (cart[item.id] ?? 0)), 0);
  return subtotalMc + (subtotalMc > 0 ? deliveryFeeMc : 0);
}

export function formatGhs(value) {
  return `GHS ${Number(value ?? 0).toFixed(2)}`;
}

export function preferredStudentVendorId(vendors, currentVendorId) {
  if (!Array.isArray(vendors) || vendors.length === 0) {
    return "";
  }

  if (currentVendorId && vendors.some((vendor) => vendor.id === currentVendorId)) {
    return currentVendorId;
  }

  return vendors.find((vendor) => vendor.is_open !== false)?.id ?? vendors[0]?.id ?? "";
}

export function toIsoStringFromDatetimeLocal(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function transitionSuccessMessage(nextStatus) {
  if (nextStatus === "accepted") return "Order accepted. Start preparing the meal when you are ready.";
  if (nextStatus === "preparing") return "Meal marked as preparing. Mark it ready when cooking is complete.";
  if (nextStatus === "ready_for_pickup") return "Order marked ready for pickup. Riders can now see and claim this job.";
  if (nextStatus === "picked_up") return "Job accepted at pickup. Start delivery when you leave the vendor.";
  if (nextStatus === "in_transit") return "Delivery started. Ask the student for the PIN to finish the handoff.";
  if (nextStatus === "cancelled") return "Order cancelled successfully.";
  return `Order moved to ${nextStatus}.`;
}

export function isConnectionIssueMessage(message) {
  const text = String(message ?? "").toLowerCase();
  return text.includes("connection issue")
    || text.includes("failed to fetch")
    || text.includes("fetch failed")
    || text.includes("network error")
    || text.includes("timeout")
    || text.includes("timed out");
}

export function createClientRequestKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `cbx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeItemsForFingerprint(items) {
  return [...items]
    .map((item) => ({
      menu_item_id: String(item.menu_item_id),
      quantity: Number(item.quantity),
    }))
    .sort((left, right) => left.menu_item_id.localeCompare(right.menu_item_id));
}

export function buildOrderRequestFingerprint({
  profileId,
  vendorProfileId,
  items,
  deliveryFeeMc,
  scheduledForIso,
  dropoffLocationId,
  dropoffRoomNote,
}) {
  return JSON.stringify({
    profileId: String(profileId ?? ""),
    vendorProfileId: String(vendorProfileId ?? ""),
    items: normalizeItemsForFingerprint(items),
    deliveryFeeMc: Number(deliveryFeeMc ?? 0).toFixed(2),
    scheduledForIso: scheduledForIso ?? null,
    dropoffLocationId: String(dropoffLocationId ?? ""),
    dropoffRoomNote: String(dropoffRoomNote ?? "").trim(),
  });
}

export function buildTopupRequestFingerprint(profileId, amountGhs) {
  return JSON.stringify({
    profileId: String(profileId ?? ""),
    amountGhs: Number(amountGhs ?? 0).toFixed(2),
  });
}

export function normalizeMenuItemLabel(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function buildReorderCart(order, activeMenuItems) {
  const byId = new Map((activeMenuItems ?? []).map((item) => [item.id, item]));
  const byName = new Map(
    (activeMenuItems ?? []).map((item) => [normalizeMenuItemLabel(item.name), item]),
  );
  const nextCart = {};
  let matchedCount = 0;

  for (const item of order?.order_items ?? []) {
    const match = byId.get(item.menu_item_id)
      ?? byName.get(normalizeMenuItemLabel(item.item_name));
    const quantity = Math.max(0, Number(item.quantity ?? 0));

    if (!match || quantity <= 0) {
      continue;
    }

    nextCart[match.id] = (nextCart[match.id] ?? 0) + quantity;
    matchedCount += 1;
  }

  return {
    cart: nextCart,
    matchedCount,
    missingCount: Math.max(0, Number(order?.order_items?.length ?? 0) - matchedCount),
  };
}

export function readStoredIntent(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredIntent(storageKey, value) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Ignore storage failures and continue with the current request.
  }
}

export function clearPendingIntent(storageKey, profileId = null) {
  try {
    if (!profileId) {
      window.localStorage.removeItem(storageKey);
      return;
    }

    const existing = readStoredIntent(storageKey);
    if (!existing || existing.profileId === profileId) {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // Ignore storage failures.
  }
}

export function getOrCreatePendingIntent(storageKey, { profileId, fingerprint, ttlMs }) {
  const existing = readStoredIntent(storageKey);
  const now = Date.now();

  if (
    existing
    && existing.profileId === profileId
    && existing.fingerprint === fingerprint
    && typeof existing.client_request_key === "string"
    && existing.client_request_key
    && Number(existing.createdAt ?? 0) > 0
    && (now - Number(existing.createdAt)) < ttlMs
  ) {
    return existing;
  }

  const next = {
    profileId,
    fingerprint,
    client_request_key: createClientRequestKey(),
    createdAt: now,
  };

  writeStoredIntent(storageKey, next);
  return next;
}

export function blockedActionMessage(message, fallback) {
  const text = (message ?? "").toLowerCase();

  if (isConnectionIssueMessage(text)) {
    return "Connection issue. Please try again.";
  }

  if (text.includes("invalid jwt")) {
    return "Your session expired. Refresh the page and sign in again, then retry.";
  }

  if (text.includes("verify your email")) {
    return "Please verify your email to continue.";
  }

  if (text.includes("scheduled") && text.includes("before")) {
    return "This scheduled order is still locked. Wait until its scheduled time before taking action.";
  }

  if (text.includes("not allowed") || text.includes("forbidden")) {
    return "This action is blocked for your account or the order's current state.";
  }

  if (text.includes("must be handled through its dedicated workflow")) {
    return "This order is already in a later step. Use the matching pickup or delivery action for its current state.";
  }

  if (text.includes("must be ready_for_pickup before a rider can be assigned")) {
    return "This order is no longer ready for rider assignment.";
  }

  if (text.includes("must be rider_assigned before pickup can be confirmed")) {
    return "This order is no longer waiting for pickup confirmation.";
  }

  if (text.includes("must be in_transit before delivery can be confirmed")) {
    return "This order is not ready for delivery confirmation yet.";
  }

  if (text.includes("current status is delivered")) {
    return "This order is already completed.";
  }

  if (text.includes("current status is picked_up")) {
    return "Pickup was already confirmed for this order.";
  }

  if (text.includes("current status is in_transit")) {
    return "Delivery is already in progress for this order.";
  }

  if (text.includes("pending approval")) {
    return "This vendor is still pending approval.";
  }

  if (text.includes("not approved")) {
    return "This vendor is not approved to receive orders.";
  }

  if (text.includes("verification") && text.includes("pending")) {
    return "Your rider verification is still pending.";
  }

  if (text.includes("verification") && text.includes("rejected")) {
    return "Your rider verification was rejected.";
  }

  if (text.includes("go online")) {
    return "Go online before claiming jobs.";
  }

  if (text.includes("offline")) {
    return "Only online riders can receive or claim jobs.";
  }

  if (text.includes("2 active orders")) {
    return "Batch limit reached. Complete one active delivery before adding another.";
  }

  if (text.includes("active orders") && text.includes("complete one before adding another")) {
    return "You are at your active delivery limit. Complete one before taking another job.";
  }

  if (text.includes("same vendor")) {
    return "Only orders from the same vendor can be added to this pickup run.";
  }

  if (text.includes("10 minutes")) {
    return "Only orders readied within 10 minutes can be added to the same pickup run.";
  }

  if (text.includes("current delivery leg")) {
    return "Finish the current delivery leg before adding another order.";
  }

  if (text.includes("dropoff_location_id is required") || text.includes("drop-off location")) {
    return "Choose a campus drop-off point before placing this order.";
  }

  if (text.includes("insufficient available balance")) {
    return "Insufficient meal balance. Add funds or reduce your order total and try again.";
  }

  if (text.includes("no rider")) {
    return "No rider available right now. Please try again shortly.";
  }

  if (text.includes("maximum number of active orders right now")) {
    return "This vendor is handling the maximum number of active orders right now. Please try again shortly.";
  }

  if (text.includes("active issue is already open")) {
    return "An issue is already open for this order. Admin will review it from the existing report.";
  }

  return message || fallback;
}

export function pickupActionMessage(message, orderId, enteredCode, knownOrders) {
  const text = (message ?? "").toLowerCase();
  const normalizedCode = String(enteredCode ?? "").trim().toUpperCase();

  if (normalizedCode) {
    const matchedOrder = knownOrders.find((order) => order.order_code === normalizedCode);

    if (matchedOrder && matchedOrder.id !== orderId) {
      return "This code belongs to another order. Check the package label and try again.";
    }
  }

  if (text.includes("order code is incorrect")) {
    return "Incorrect package code. Check the package label and try again.";
  }

  if (text.includes("order_code is required")) {
    return "Enter the package code before confirming pickup.";
  }

  if (text.includes("must be rider_assigned")) {
    return "This order is no longer waiting for pickup confirmation.";
  }

  if (text.includes("only the assigned rider")) {
    return "This pickup is assigned to another rider.";
  }

  if (text.includes("order not found")) {
    return "This order could not be found. Refresh and try again.";
  }

  return blockedActionMessage(message, "Pickup could not be confirmed. Check the package label and try again.");
}

export function identityErrorMessage(error) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const text = message.toLowerCase();

  if (text.includes("user already registered") || text.includes("already been registered")) {
    return "An account with this email already exists. Sign in instead.";
  }

  if (text.includes("profiles_phone_unique") || (text.includes("phone") && text.includes("duplicate"))) {
    return "This phone number is already in use.";
  }

  if (text.includes("profiles_username_unique") || (text.includes("username") && text.includes("duplicate"))) {
    return "That username is already taken.";
  }

  if (text.includes("profiles_username_format_check")) {
    return "Username can only use letters, numbers, and underscores, with 3 to 20 characters.";
  }

  return message;
}

export function isEmailVerifiedUser(user) {
  return Boolean(
    user?.email_confirmed_at
    || user?.confirmed_at
    || user?.email_verified
    || user?.user_metadata?.email_verified,
  );
}

export function isEmailVerificationPendingMessage(message) {
  const text = String(message ?? "").toLowerCase();
  return text.includes("email not confirmed")
    || text.includes("confirm your email")
    || text.includes("verify your email");
}

export function verificationRestrictionMessage(role) {
  if (role === "student") {
    return "Please verify your email to continue. Ordering stays locked until your address is confirmed.";
  }

  if (role === "vendor" || role === "rider") {
    return "Please verify your email to continue. Payout requests stay locked until your address is confirmed.";
  }

  return "Please verify your email to continue.";
}

export function FullScreenLoader({ message }) {
  if (isRoleAppBuild() && currentAppRole) {
    const RoleIcon = roleIcon(currentAppRole);
    return (
      <main className={`app-shell role-${currentAppRole} page-dashboard`}>
        <header className="app-header">
          <div className="brand-lockup">
            <div className="brand-copy">
              <span className="brand-name-text">ChopBox</span>
              <div className="brand-role-row">
                <span className="brand-role-icon" aria-hidden="true">
                  <RoleIcon size={16} strokeWidth={2} />
                </span>
                <h1>{roleTitle(currentAppRole)}</h1>
              </div>
            </div>
          </div>
          <div className="header-actions">
            <button type="button" className="secondary icon-button" disabled>
              <RefreshCw size={18} strokeWidth={1.9} />
            </button>
          </div>
        </header>
        <div className="shell-content">
          <ShellContentLoader message={message} />
        </div>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      <div className="cbx-branded-loader">
        <span className="cbx-branded-loader__wordmark">ChopBox</span>
        <div className="cbx-branded-loader__spinner" />
        <span className="cbx-branded-loader__message">{message}</span>
      </div>
    </main>
  );
}

export function ShellContentLoader({ message }) {
  return (
    <section className="card full-width">
      <div className="cbx-shell-loader">
        <div className="cbx-shell-loader__spinner" />
        <span className="cbx-shell-loader__message">{message}</span>
      </div>
    </section>
  );
}

export function isStandaloneDisplayMode() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true;
}

export function pageMetadata(pathname, profileRole) {
  if (isRoleAppBuild()) {
    const roleLabel = getAppRoleLabel(currentAppRole);

    if (pathname === "/reset-password") {
      return {
        title: `Reset your password | ${roleLabel} | ChopBox`,
        description: `Reset your password and return to the ${roleLabel.toLowerCase()} ChopBox app.`,
      };
    }

    if (pathname === "/support") {
      return {
        title: `${roleLabel} Support | ChopBox`,
        description: `Get help with ${roleLabel.toLowerCase()} app access, account flow, and operational guidance in ChopBox.`,
      };
    }

    if (pathname === "/settings") {
      return {
        title: `${roleLabel} Settings | ChopBox`,
        description: `Manage preferences and account settings for the ${roleLabel.toLowerCase()} ChopBox app.`,
      };
    }

    if (pathname === "/profile") {
      return {
        title: `${roleLabel} Profile | ChopBox`,
        description: `Manage your profile details for the ${roleLabel.toLowerCase()} ChopBox app.`,
      };
    }

    if (pathname === "/terms") {
      return {
        title: `Terms & Conditions | ${roleLabel} | ChopBox`,
        description: "Review the current ChopBox terms, wallet rules, and platform conditions.",
      };
    }

    return {
      title: `ChopBox ${roleLabel}`,
      description: roleLabel === "Student"
        ? "Order campus meals, manage meal credits, and keep your food budget focused with ChopBox Student."
        : roleLabel === "Vendor"
          ? "Manage vendor orders, menu flow, and campus delivery handoffs in ChopBox Vendor."
          : roleLabel === "Rider"
            ? "Track delivery jobs, pickup steps, and payout progress with ChopBox Rider."
            : "Monitor operations, orders, vendors, riders, and controls in the ChopBox admin desk.",
    };
  }

  if (pathname === "/") {
    return {
      title: "ChopBox | Food money stays food money on campus",
      description: "ChopBox connects students, vendors, and riders through a structured meal-credit system built for reliable campus feeding.",
    };
  }

  if (pathname === "/why-chopbox") {
    return {
      title: "Why ChopBox | Built on need",
      description: "Learn why ChopBox exists and how it aligns student meal access, vendor demand, and campus delivery into one system.",
    };
  }

  if (pathname === "/how-it-works") {
    return {
      title: "How ChopBox Works | Protected meal flow",
      description: "See how ChopBox funds meal credits, protects vendor demand, and structures delivery for dependable campus meals.",
    };
  }

  if (pathname === "/vendors/apply") {
    return {
      title: "Apply as a Vendor | ChopBox",
      description: "Apply to join ChopBox as a campus food vendor and move through a clear public onboarding and approval flow.",
    };
  }

  if (pathname === "/vendors/status") {
    return {
      title: "Vendor Application Status | ChopBox",
      description: "Check the current status of your ChopBox vendor application using your application code and email address.",
    };
  }

  if (pathname === "/student" && !profileRole) {
    return {
      title: "ChopBox for Students | Meal Credits that stay for food",
      description: "ChopBox turns money into Meal Credits so students can keep food money focused on meals, campus vendors, and delivery that fits real campus movement.",
    };
  }

  if (pathname === "/vendor" && !profileRole) {
    return {
      title: "ChopBox for Vendors | Meal-ready campus demand",
      description: "ChopBox helps campus vendors serve students whose food money is already set aside through Meal Credits, with clearer kitchen flow and cleaner delivery handoff.",
    };
  }

  if (pathname === "/rider" && !profileRole) {
    return {
      title: "ChopBox for Riders | Clearer campus meal delivery",
      description: "ChopBox gives campus riders a clearer pickup, drop-off, and confirmation flow built around student Meal Credit orders.",
    };
  }

  if (pathname === "/start" || (!profileRole && isRoleDashboardPath(pathname))) {
    return {
      title: "Start with ChopBox | Sign in to your meal app",
      description: "Sign in to ChopBox to top up meal credits, order campus meals, and stay on top of your food budget.",
    };
  }

  if (pathname === "/reset-password") {
    return {
      title: "Reset your password | ChopBox",
      description: "Reset your ChopBox password and return to your campus meal flow.",
    };
  }

  if (pathname === "/support") {
    return {
      title: "Support & Help | ChopBox",
      description: "Get help with ChopBox orders, wallet rules, support questions, and campus delivery guidance.",
    };
  }

  if (pathname === "/settings") {
    return {
      title: "Settings | ChopBox",
      description: "Manage your ChopBox account, preferences, and session settings.",
    };
  }

  if (pathname === "/profile") {
    return {
      title: "Profile | ChopBox",
      description: "Manage your ChopBox identity, account details, and profile settings.",
    };
  }

  if (pathname === "/terms") {
    return {
      title: "Terms & Conditions | ChopBox",
      description: "Review the current ChopBox terms, wallet rules, and platform conditions.",
    };
  }

  if (profileRole === "vendor") {
    return {
      title: "ChopBox Vendor",
      description: "Manage vendor orders, menu flow, and campus delivery handoffs in ChopBox.",
    };
  }

  if (profileRole === "rider") {
    return {
      title: "ChopBox Rider",
      description: "Track delivery jobs, pickup steps, and payout progress with ChopBox Rider.",
    };
  }

  if (profileRole === "admin") {
    return {
      title: "ChopBox Admin",
      description: "Monitor operations, orders, vendors, riders, and controls in the ChopBox admin desk.",
    };
  }

  return {
    title: "ChopBox Student",
    description: "Order campus meals, manage meal credits, and keep your food budget focused with ChopBox.",
  };
}

export function upsertHeadTag(selector, createTag, apply) {
  if (typeof document === "undefined") {
    return;
  }

  const existing = document.head.querySelector(selector);
  const element = existing ?? document.createElement(createTag);
  apply(element);

  if (!existing) {
    document.head.appendChild(element);
  }
}

export function syncPageMetadata(pathname, profileRole) {
  if (typeof document === "undefined") {
    return;
  }

  const { title, description } = pageMetadata(pathname, profileRole);
  const canonicalUrl = buildCanonicalUrl(pathname);
  const shareImage = buildCanonicalUrl(currentAppIcon512());

  document.title = title;

  upsertHeadTag("meta[name='description']", "meta", (element) => {
    element.setAttribute("name", "description");
    element.setAttribute("content", description);
  });

  [
    ["meta[property='og:title']", "og:title", title],
    ["meta[property='og:description']", "og:description", description],
    ["meta[property='og:type']", "og:type", "website"],
    ["meta[property='og:url']", "og:url", canonicalUrl],
    ["meta[property='og:image']", "og:image", shareImage],
    ["meta[name='twitter:card']", "twitter:card", "summary"],
    ["meta[name='twitter:title']", "twitter:title", title],
    ["meta[name='twitter:description']", "twitter:description", description],
    ["meta[name='twitter:image']", "twitter:image", shareImage],
  ].forEach(([selector, key, value]) => {
    const attribute = key.startsWith("og:") ? "property" : "name";

    upsertHeadTag(selector, "meta", (element) => {
      element.setAttribute(attribute, key);
      element.setAttribute("content", value);
    });
  });

  upsertHeadTag("link[rel='canonical']", "link", (element) => {
    element.setAttribute("rel", "canonical");
    element.setAttribute("href", canonicalUrl);
  });
}