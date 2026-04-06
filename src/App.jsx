import WhyChopBox from './components/WhyChopBox';
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  Lock, ShieldCheck, Clock, Heart, ArrowRight, Zap, Target, Landmark, ShieldAlert, CheckCircle2,
  RefreshCw, WalletMinimal, Bell, ChevronDown, LogOut, MailCheck,
  Settings, LifeBuoy, ReceiptText, GraduationCap, Store, Bike, Shield,
} from 'lucide-react';
import StatusBanner from "./components/StatusBanner.jsx";
import NotificationsPanel from "./components/NotificationsPanel.jsx";
import AccountWorkspaceShell from "./components/AccountWorkspaceShell.jsx";
import {
  currentAppIcon512,
  currentAppRole,
  getAppRoleLabel,
  getRoleAppUrl,
  getPublicSiteUrl,
  isRoleAppBuild,
  isWebAppBuild,
  resolveAuthTargetRole,
} from "./lib/appConfig.js";
import { supabase, syncSessionToInstallScope } from "./lib/supabase.js";
import {
  approveManualTopup,
  adminCancelStuckOrder,
  adminFlagOrderAttention,
  adminOverrideOrderStatus,
  adminApprovePayout,
  adminMarkPayoutPaid,
  adminReviewVendorApplication,
  adminRejectPayout,
  adminReleaseRiderClaim,
  adminUpdateOperationalSettings,
  adminUpdateOrderIssue,
  adminSetRiderCapacity,
  adminSetRiderVerification,
  adminSetVendorCapacity,
  adminSetVendorApproval,
  acceptCurrentTerms,
  claimRiderJob,
  confirmOrderPickup,
  confirmDelivery,
  createVendorMenuItem,
  getAdminOpsSnapshot,
  getDirectoryOptions,
  getDropoffLocations,
  getMyNotifications,
  getMyTopupTransactions,
  getMyPayoutRequests,
  getMyProfile,
  getMyRiderEarnings,
  getMyVendorEarnings,
  getVisibleOrderIssues,
  getMyWallet,
  getOrdersForRole,
  getRiderAvailableJobs,
  getVendorMenuItems,
  getSession,
  markOrderEarningsAvailable,
  onAuthStateChange,
  placeOrder,
  assignRider,
  markAllNotificationsRead,
  markNotificationRead,
  removePushDeviceToken,
  resendVerificationEmail,
  requestPasswordReset,
  requestRiderPayout,
  requestVendorPayout,
  reportOrderIssue,
  removeVendorMenuItemImage,
  rejectManualTopup,
  initializePaystackTopup,
  runSystemReconcile,
  completeOnboarding,
  setRiderOnlineState,
  setVendorOpenState,
  signUp,
  signInWithPassword,
  signOut,
  transitionOrder,
  updateMyPassword,
  updateMyProfile,
  updateVendorMenuItem,
  uploadVendorMenuItemImage,
  uploadMyAvatar,
  upsertPushDeviceToken,
  verifyPaystackTopup,
} from "./lib/api.js";
import { deleteCurrentPushToken, getCurrentPushToken, getPushPermissionState, isPushNotificationSupported } from "./lib/push.js";
import { isPushMessagingConfigured, isRoleDashboardPath, isSpecialAppPath, resolveInstallScope, roleDashboardPath, syncManifestHref } from "./lib/pwa.js";
import { resolveGatewayRoleState, resolvePreferredStartRole, resolveRoleRouteRedirect } from "./lib/roleGateway.js";
import { buildCanonicalUrl } from "./lib/site.js";
import { clearCachedRole, persistCachedRole } from "./lib/roleCache.js";
import { hasAcceptedCurrentTerms } from "./lib/terms.js";

const DEFAULT_DELIVERY_FEE_MC = 5;
const ACTIVE_RIDER_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
const RIDER_PAYOUT_MINIMUM_MC = 50;
const SCHEDULE_ORDER_LEAD_TIME_MINUTES = 15;
const ONBOARDING_COMPLETED_STORAGE_KEY = "onboarding_completed";
const FIRST_ENTRY_FLOW_STORAGE_KEY = "has_seen_first_entry_flow";
const LEGACY_MICRO_STORY_STORAGE_KEY = "chopbox.microStoryIntroSeen.v1";
const PENDING_ORDER_REQUEST_STORAGE_KEY = "chopbox.pendingOrderRequest.v1";
const PENDING_TOPUP_REQUEST_STORAGE_KEY = "chopbox.pendingTopupRequest.v1";
const PENDING_ORDER_INTENT_TTL_MS = 10 * 60 * 1000;
const PENDING_TOPUP_INTENT_TTL_MS = 30 * 60 * 1000;
const SYSTEM_RECONCILE_COOLDOWN_MS = 60 * 1000;
const EMPTY_VENDOR_MENU_FORM = {
  name: "",
  description: "",
  price_mc: "10.00",
  imageFile: null,
};

const AuthScreen = lazy(() => import("./components/Auth.jsx"));
const AuthCallback = lazy(() => import("./components/AuthCallback.jsx"));
const MicroStoryIntro = lazy(() => import("./components/MicroStoryIntro.jsx"));
const ResetPasswordPage = lazy(() => import("./components/ResetPasswordPage.jsx"));
const PublicShell = lazy(() => import("./components/PublicShell.jsx"));
const PublicLandingPage = lazy(() => import("./components/PublicLandingPage.jsx"));
const PublicVendorApplicationPage = lazy(() => import("./components/PublicVendorApplicationPage.jsx"));
const PublicProcessPage = lazy(() => import("./components/PublicProcessPage.jsx"));
const PublicVendorHighlightPage = lazy(() => import("./components/PublicVendorHighlightPage.jsx"));
const OnboardingScreen = lazy(() => import("./components/OnboardingScreen.jsx"));
const RoleGatewayScreen = lazy(() => import("./components/RoleGatewayScreen.jsx"));
const StartLauncherScreen = lazy(() => import("./components/StartLauncherScreen.jsx"));
const TermsPage = lazy(() => import("./components/TermsPage.jsx"));
const TermsAcceptanceGate = lazy(() => import("./components/TermsAcceptanceGate.jsx"));
const ProfilePage = lazy(() => import("./components/ProfilePage.jsx"));
const SettingsPage = lazy(() => import("./components/SettingsPage.jsx"));
const SupportPage = lazy(() => import("./components/SupportPage.jsx"));
const StudentDashboard = lazy(() => import("./components/StudentDashboard.jsx"));
const VendorDashboard = lazy(() => import("./components/VendorDashboard.jsx"));
const RiderDashboard = lazy(() => import("./components/RiderDashboard.jsx"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard.jsx"));
// RoleMismatchScreen removed as cross-domain redirects handle this upfront

function readMicroStoryIntroSeen() {
  try {
    return window.localStorage.getItem(ONBOARDING_COMPLETED_STORAGE_KEY) === "true"
      || window.localStorage.getItem(LEGACY_MICRO_STORY_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

function readFirstEntryFlowFlags() {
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

function hasSeenFirstEntryFlow(profileId) {
  if (!profileId) {
    return true;
  }

  const flags = readFirstEntryFlowFlags();
  return flags[profileId] === true;
}

function markFirstEntryFlowSeen(profileId) {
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

function roleTitle(role) {
  if (role === "student") return "Student";
  if (role === "vendor") return "Vendor";
  if (role === "rider") return "Rider";
  return "Admin";
}

function roleIcon(role) {
  if (role === "student") return GraduationCap;
  if (role === "vendor") return Store;
  if (role === "rider") return Bike;
  return Shield;
}

function profileDisplayName(profile) {
  return profile?.business_name || profile?.full_name || profile?.username || roleTitle(profile?.role);
}

function getStudentOrderTotal(menuItems, cart, deliveryFeeMc) {
  const subtotalMc = menuItems.reduce((sum, item) => sum + (item.price_mc * (cart[item.id] ?? 0)), 0);
  return subtotalMc + (subtotalMc > 0 ? deliveryFeeMc : 0);
}

function formatGhs(value) {
  return `GHS ${Number(value ?? 0).toFixed(2)}`;
}

function preferredStudentVendorId(vendors, currentVendorId) {
  if (!Array.isArray(vendors) || vendors.length === 0) {
    return "";
  }

  if (currentVendorId && vendors.some((vendor) => vendor.id === currentVendorId)) {
    return currentVendorId;
  }

  return vendors.find((vendor) => vendor.is_open !== false)?.id ?? vendors[0]?.id ?? "";
}

function toIsoStringFromDatetimeLocal(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function transitionSuccessMessage(nextStatus) {
  if (nextStatus === "accepted") return "Order accepted. Start preparing the meal when you are ready.";
  if (nextStatus === "preparing") return "Meal marked as preparing. Mark it ready when cooking is complete.";
  if (nextStatus === "ready_for_pickup") return "Order marked ready for pickup. Riders can now see and claim this job.";
  if (nextStatus === "picked_up") return "Job accepted at pickup. Start delivery when you leave the vendor.";
  if (nextStatus === "in_transit") return "Delivery started. Ask the student for the PIN to finish the handoff.";
  if (nextStatus === "cancelled") return "Order cancelled successfully.";
  return `Order moved to ${nextStatus}.`;
}

function isConnectionIssueMessage(message) {
  const text = String(message ?? "").toLowerCase();
  return text.includes("connection issue")
    || text.includes("failed to fetch")
    || text.includes("fetch failed")
    || text.includes("network error")
    || text.includes("timeout")
    || text.includes("timed out");
}

function createClientRequestKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `cbx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeItemsForFingerprint(items) {
  return [...items]
    .map((item) => ({
      menu_item_id: String(item.menu_item_id),
      quantity: Number(item.quantity),
    }))
    .sort((left, right) => left.menu_item_id.localeCompare(right.menu_item_id));
}

function buildOrderRequestFingerprint({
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

function buildTopupRequestFingerprint(profileId, amountGhs) {
  return JSON.stringify({
    profileId: String(profileId ?? ""),
    amountGhs: Number(amountGhs ?? 0).toFixed(2),
  });
}

function normalizeMenuItemLabel(value) {
  return String(value ?? "").trim().toLowerCase();
}

function buildReorderCart(order, activeMenuItems) {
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

function readStoredIntent(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredIntent(storageKey, value) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Ignore storage failures and continue with the current request.
  }
}

function clearPendingIntent(storageKey, profileId = null) {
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

function getOrCreatePendingIntent(storageKey, { profileId, fingerprint, ttlMs }) {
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

function blockedActionMessage(message, fallback) {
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

function pickupActionMessage(message, orderId, enteredCode, knownOrders) {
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

function identityErrorMessage(error) {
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

function isEmailVerifiedUser(user) {
  return Boolean(
    user?.email_confirmed_at
    || user?.confirmed_at
    || user?.email_verified
    || user?.user_metadata?.email_verified,
  );
}

function isEmailVerificationPendingMessage(message) {
  const text = String(message ?? "").toLowerCase();
  return text.includes("email not confirmed")
    || text.includes("confirm your email")
    || text.includes("verify your email");
}

function verificationRestrictionMessage(role) {
  if (role === "student") {
    return "Please verify your email to continue. Ordering stays locked until your address is confirmed.";
  }

  if (role === "vendor" || role === "rider") {
    return "Please verify your email to continue. Payout requests stay locked until your address is confirmed.";
  }

  return "Please verify your email to continue.";
}

function FullScreenLoader({ message }) {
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

function ShellContentLoader({ message }) {
  return (
    <section className="card full-width">
      <div className="cbx-shell-loader">
        <div className="cbx-shell-loader__spinner" />
        <span className="cbx-shell-loader__message">{message}</span>
      </div>
    </section>
  );
}

function isStandaloneDisplayMode() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true;
}

function pageMetadata(pathname, profileRole) {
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

function upsertHeadTag(selector, createTag, apply) {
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

function syncPageMetadata(pathname, profileRole) {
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

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [locationSearch, setLocationSearch] = useState(() => window.location.search);
  const [storyIntroSeen, setStoryIntroSeen] = useState(() => readMicroStoryIntroSeen());
  const [gatewayRole, setGatewayRole] = useState(() => {
    let urlRole = null;
    if (typeof window !== "undefined") {
      urlRole = new URLSearchParams(window.location.search).get("role");
    }
    return resolvePreferredStartRole({
      pathname: window.location.pathname,
      preferredRole: urlRole,
      isStandalone: isStandaloneDisplayMode(),
    });
  });
  const [startGatewayTask, setStartGatewayTask] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [orders, setOrders] = useState([]);
  const [orderIssues, setOrderIssues] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [dropoffLocations, setDropoffLocations] = useState([]);
  const [studentMenuItems, setStudentMenuItems] = useState([]);
  const [vendorMenuItems, setVendorMenuItems] = useState([]);
  const [vendorEarnings, setVendorEarnings] = useState([]);
  const [availableJobs, setAvailableJobs] = useState([]);
  const [riderEarnings, setRiderEarnings] = useState([]);
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [manualTopupRequests, setManualTopupRequests] = useState([]);
  const [adminOps, setAdminOps] = useState(null);
  const [loadingApp, setLoadingApp] = useState(true);
  const [authPending, setAuthPending] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [onboardingPending, setOnboardingPending] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [profilePending, setProfilePending] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [status, setStatus] = useState(null);
  const [studentFirstEntryActive, setStudentFirstEntryActive] = useState(false);
  const [studentForm, setStudentForm] = useState({
    vendor_profile_id: "",
    timing: "now",
    scheduled_for: "",
    dropoff_location_id: "",
    dropoff_room_note: "",
  });
  const [vendorMenuForm, setVendorMenuForm] = useState(EMPTY_VENDOR_MENU_FORM);
  const [manualTopupForm, setManualTopupForm] = useState({
    amount_ghs: "20",
  });
  const [studentCart, setStudentCart] = useState({});
  const [pins, setPins] = useState({
    generated: {},
    entered: {},
  });
  const [handledPaystackReference, setHandledPaystackReference] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [studentOrderConfirmation, setStudentOrderConfirmation] = useState(null);
  const [termsAcceptedChecked, setTermsAcceptedChecked] = useState(false);
  const [pushPending, setPushPending] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushToken, setPushToken] = useState("");
  const [pushPermissionState, setPushPermissionState] = useState(() => getPushPermissionState());
  const profileMenuRef = useRef(null);
  const actionLockRef = useRef(false);
  const reconcileStateRef = useRef({
    inFlight: false,
    lastAttemptAt: 0,
    lastUserId: "",
  });
  const sessionUserId = session?.user?.id ?? "";
  const webAppBuild = isWebAppBuild();
  const roleAppBuild = isRoleAppBuild();
  const lockedBuildRole = roleAppBuild ? currentAppRole : null;
  const standaloneDisplayMode = isStandaloneDisplayMode();
  const gatewayState = resolveGatewayRoleState({ session, profile });
  const routeRedirect = resolveRoleRouteRedirect({
    pathname,
    session,
    profile,
    isStandalone: standaloneDisplayMode,
    appRole: currentAppRole,
  });
  const roleMismatch = roleAppBuild
    && Boolean(session)
    && Boolean(profile?.role)
    && profile.role !== lockedBuildRole;
  const expectedRoleUrl = roleMismatch
    ? (getRoleAppUrl(profile?.role, "/") || getRoleAppUrl(profile?.role, roleDashboardPath(profile?.role)))
    : "";

  function resolveGatewayRoleForPath(nextPathname, nextSearch = "") {
    const preferredRole = new URLSearchParams(nextSearch).get("role");
    return resolvePreferredStartRole({
      pathname: nextPathname,
      preferredRole,
      isStandalone: standaloneDisplayMode,
    });
  }

  function syncLocationState(nextUrl = window.location.href) {
    const parsedUrl = nextUrl instanceof URL
      ? nextUrl
      : new URL(nextUrl, window.location.origin);

    setPathname(parsedUrl.pathname);
    setLocationSearch(parsedUrl.search);

    const nextPreferredRole = parsedUrl.searchParams.get("role");
    if (nextPreferredRole || parsedUrl.pathname === "/start") {
      setGatewayRole(resolveGatewayRoleForPath(parsedUrl.pathname, parsedUrl.search));
    }
  }

  function buildStartPath(preferredRole = gatewayRole) {
    const resolvedRole = resolvePreferredStartRole({
      pathname: "/start",
      preferredRole,
      isStandalone: standaloneDisplayMode,
    });

    return `/start?role=${encodeURIComponent(resolvedRole)}`;
  }

  function buildTermsPath(preferredRole = gatewayRole) {
    const resolvedRole = resolvePreferredStartRole({
      pathname: "/terms",
      preferredRole,
      isStandalone: standaloneDisplayMode,
    });

    return `/terms?role=${encodeURIComponent(resolvedRole)}`;
  }

  function navigateTo(nextPath) {
    const nextUrl = new URL(nextPath, window.location.origin);

    if (
      window.location.pathname === nextUrl.pathname
      && window.location.search === nextUrl.search
    ) {
      return;
    }

    window.history.pushState({}, "", nextUrl.toString());
    syncLocationState(nextUrl);
  }

  function openRoleApp(role, fallbackPath = "/") {
    const preferredTarget = getRoleAppUrl(role, fallbackPath);
    const fallbackTarget = fallbackPath === "/" ? getRoleAppUrl(role, roleDashboardPath(role)) : getRoleAppUrl(role, "/");
    const targetUrl = preferredTarget || fallbackTarget;

    if (!targetUrl) {
      return false;
    }

    window.location.assign(targetUrl);
    return true;
  }

  function openStartGateway(preferredRole = gatewayRole) {
    const nextRole = resolvePreferredStartRole({
      pathname: "/start",
      preferredRole,
      isStandalone: standaloneDisplayMode,
    });

    if (!webAppBuild && roleAppBuild) {
      const publicStartUrl = getPublicSiteUrl();
      if (publicStartUrl) {
        const base = publicStartUrl.endsWith("/") ? `${publicStartUrl}start` : `${publicStartUrl}/start`;
        window.location.assign(`${base}?role=${encodeURIComponent(nextRole)}`);
        return;
      }
      navigateTo("/");
      return;
    }

    setAuthError("");
    setAuthMessage("");
    setPendingVerificationEmail("");
    setGatewayRole(nextRole);
    setStartGatewayTask(null);
    navigateTo(buildStartPath(nextRole));
  }

  function currentRoleInstallScope(roleOverride = profile?.role) {
    return roleOverride || currentAppRole || "web";
  }

  function authRedirectRole(roleOverride = null) {
    return resolveAuthTargetRole(roleOverride ?? profile?.role ?? gatewayRole);
  }

  function completeStoryIntro() {
    setStoryIntroSeen(true);

    try {
      window.localStorage.setItem(ONBOARDING_COMPLETED_STORAGE_KEY, "true");
      window.localStorage.setItem(LEGACY_MICRO_STORY_STORAGE_KEY, "1");
    } catch {
      // Ignore storage write failures and continue into the auth flow.
    }
  }

  function beginActionLock() {
    if (actionLockRef.current || actionPending) {
      return false;
    }

    actionLockRef.current = true;
    setActionPending(true);
    return true;
  }

  function endActionLock() {
    actionLockRef.current = false;
    setActionPending(false);
  }

  async function maybeRunSystemReconcile() {
    if (!sessionUserId) {
      return;
    }

    const state = reconcileStateRef.current;
    const now = Date.now();

    if (state.inFlight) {
      return;
    }

    if (
      state.lastUserId === sessionUserId
      && (now - state.lastAttemptAt) < SYSTEM_RECONCILE_COOLDOWN_MS
    ) {
      return;
    }

    state.inFlight = true;
    state.lastAttemptAt = now;
    state.lastUserId = sessionUserId;

    try {
      await runSystemReconcile({});
    } catch {
      // Reconcile is best-effort and should never block normal app refreshes.
    } finally {
      state.inFlight = false;
    }
  }

  useEffect(() => {
    const handlePopState = () => syncLocationState();
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    const manifestRole = pathname === "/" || pathname === "/start" ? null : profile?.role;
    syncManifestHref(pathname, manifestRole);
  }, [pathname, profile?.role]);

  useEffect(() => {
    resolveInstallScope(pathname);
  }, [pathname]);

  useEffect(() => {
    syncPageMetadata(pathname, profile?.role);
  }, [pathname, profile?.role]);

  useEffect(() => {
    if (!routeRedirect || pathname === routeRedirect) {
      return;
    }

    if (routeRedirect.startsWith("http")) {
      if (session && pathname === "/start") {
        window.location.replace(routeRedirect);
      } else {
        window.location.assign(routeRedirect);
      }
    } else {
      navigateTo(routeRedirect);
    }
  }, [pathname, routeRedirect, session]);

  useEffect(() => {
    if (pathname !== "/start" && startGatewayTask) {
      setStartGatewayTask(null);
    }
  }, [pathname, startGatewayTask]);

  useEffect(() => {
    if (!session?.user) {
      return;
    }

    syncSessionToInstallScope(session, pathname);
  }, [pathname, session]);

  useEffect(() => {
    if (!isPushNotificationSupported()) {
      setPushPermissionState("unsupported");
      return undefined;
    }

    const syncPermissionState = () => {
      setPushPermissionState(getPushPermissionState());
    };

    syncPermissionState();
    window.addEventListener("focus", syncPermissionState);
    document.addEventListener("visibilitychange", syncPermissionState);

    return () => {
      window.removeEventListener("focus", syncPermissionState);
      document.removeEventListener("visibilitychange", syncPermissionState);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const currentSession = await getSession();
        if (active) {
          setSession(currentSession);
        }
      } catch (error) {
        if (active) {
          setAuthError(error instanceof Error ? error.message : "Failed to load session");
        }
      } finally {
        if (active) {
          setLoadingApp(false);
        }
      }
    }

    loadSession();

    const { data: subscription } = onAuthStateChange((nextSession) => {
      setSession(nextSession);
      setStatus(null);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (session?.user && isEmailVerifiedUser(session.user)) {
      setPendingVerificationEmail("");
      setAuthMessage("");
      setAuthError("");
    }
  }, [sessionUserId]);

  useEffect(() => {
    if (!sessionUserId || !profile || profile.role !== "student") {
      setStudentFirstEntryActive(false);
      return;
    }

    if (!profile.onboarding_completed_at || !hasAcceptedCurrentTerms(profile)) {
      return;
    }

    if (!hasSeenFirstEntryFlow(profile.id)) {
      setStudentFirstEntryActive(true);
      markFirstEntryFlowSeen(profile.id);
    }
  }, [
    sessionUserId,
    profile?.id,
    profile?.role,
    profile?.onboarding_completed_at,
    profile?.terms_accepted_at,
    profile?.terms_version,
  ]);

  useEffect(() => {
    if (!status?.message || status.persist) {
      return undefined;
    }

    const timeoutMs = status.type === "error" ? 6400 : 4200;
    const timer = window.setTimeout(() => {
      setStatus((current) => {
        if (!current?.message) return null;
        if (current.message !== status.message || current.type !== status.type) {
          return current;
        }
        return null;
      });
    }, timeoutMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [status]);

  useEffect(() => {
    if (!session) {
      clearCachedRole();
      clearPendingIntent(PENDING_ORDER_REQUEST_STORAGE_KEY);
      clearPendingIntent(PENDING_TOPUP_REQUEST_STORAGE_KEY);
      setProfile(null);
      setWallet(null);
      setOrders([]);
      setOrderIssues([]);
      setVendors([]);
      setDropoffLocations([]);
      setStudentMenuItems([]);
      setVendorMenuItems([]);
      setVendorEarnings([]);
      setAvailableJobs([]);
      setRiderEarnings([]);
      setPayoutRequests([]);
      setNotifications([]);
      setManualTopupRequests([]);
      setAdminOps(null);
      setVendorMenuForm(EMPTY_VENDOR_MENU_FORM);
      setStudentForm({
        vendor_profile_id: "",
        timing: "now",
        scheduled_for: "",
        dropoff_location_id: "",
        dropoff_room_note: "",
      });
      setStudentCart({});
      setStudentOrderConfirmation(null);
      setManualTopupForm({
        amount_ghs: "20",
      });
      setPins({
        generated: {},
        entered: {},
      });
      setAuthMessage("");
      setPendingVerificationEmail("");
      setTermsAcceptedChecked(false);
      setStudentFirstEntryActive(false);
      setStartGatewayTask(null);
      return;
    }

    let ignore = false;

    async function loadAppData() {
      try {
        setLoadingApp(true);
        await maybeRunSystemReconcile();
        const nextProfile = await getMyProfile();
        if (ignore) return;

        persistCachedRole(nextProfile);
        setProfile(nextProfile);

        if (nextProfile.role === "student") {
          const nextOrders = await getOrdersForRole();
          if (ignore) return;
          const [nextWallet, nextVendors, nextDropoffLocations, nextNotifications, nextIssues] = await Promise.all([
            getMyWallet(),
            getDirectoryOptions("vendors"),
            getDropoffLocations(),
            getMyNotifications(),
            getVisibleOrderIssues(),
          ]);
          const nextTopupRequests = await getMyTopupTransactions();

          if (ignore) return;
          const nextVendorId = preferredStudentVendorId(nextVendors, studentForm.vendor_profile_id);
          const nextMenuItems = nextVendorId
            ? await getVendorMenuItems(nextVendorId)
            : [];

          if (ignore) return;
          setOrders(nextOrders);
          setOrderIssues(nextIssues);
          setWallet(nextWallet);
          setVendors(nextVendors);
          setDropoffLocations(nextDropoffLocations);
          setStudentForm((current) => ({
            ...current,
            vendor_profile_id: nextVendorId,
          }));
          setStudentMenuItems(nextMenuItems.filter((item) => item.is_active));
          setVendorMenuItems([]);
          setVendorEarnings([]);
          setAvailableJobs([]);
          setRiderEarnings([]);
          setPayoutRequests([]);
          setNotifications(nextNotifications);
          setManualTopupRequests(nextTopupRequests);
          setAdminOps(null);
        } else if (nextProfile.role === "vendor") {
          setStudentOrderConfirmation(null);
          const [nextMenuItems, nextNotifications, nextVendorEarnings, nextPayoutRequests, nextIssues] = await Promise.all([
            getVendorMenuItems(nextProfile.id),
            getMyNotifications(),
            getMyVendorEarnings(),
            getMyPayoutRequests(),
            getVisibleOrderIssues(),
          ]);
          if (ignore) return;
          const nextOrders = nextProfile.vendor_is_approved
            ? await getOrdersForRole()
            : [];
          if (ignore) return;
          setOrders(nextOrders);
          setOrderIssues(nextIssues);
          setWallet(null);
          setVendors([]);
          setDropoffLocations([]);
          setStudentMenuItems([]);
          setVendorMenuItems(nextMenuItems);
          setVendorEarnings(nextVendorEarnings);
          setAvailableJobs([]);
          setRiderEarnings([]);
          setPayoutRequests(nextPayoutRequests);
          setNotifications(nextNotifications);
          setManualTopupRequests([]);
          setAdminOps(null);
        } else if (nextProfile.role === "rider") {
          setStudentOrderConfirmation(null);
          const [nextOrders, nextRiderEarnings, nextPayoutRequests, nextNotifications, nextIssues] = await Promise.all([
            getOrdersForRole(),
            getMyRiderEarnings(),
            getMyPayoutRequests(),
            getMyNotifications(),
            getVisibleOrderIssues(),
          ]);
          const nextAvailableJobs = nextProfile.rider_is_verified && nextProfile.rider_is_online
            ? await getRiderAvailableJobs()
            : [];
          if (ignore) return;
          setOrders(nextOrders);
          setOrderIssues(nextIssues);
          setWallet(null);
          setVendors([]);
          setDropoffLocations([]);
          setStudentMenuItems([]);
          setVendorMenuItems([]);
          setVendorEarnings([]);
          setAvailableJobs(nextAvailableJobs);
          setRiderEarnings(nextRiderEarnings);
          setPayoutRequests(nextPayoutRequests);
          setNotifications(nextNotifications);
          setManualTopupRequests([]);
          setAdminOps(null);
        } else {
          setStudentOrderConfirmation(null);
          const snapshot = await getAdminOpsSnapshot();
          if (ignore) return;
          setWallet(null);
          setOrders([]);
          setOrderIssues([]);
          setVendors([]);
          setDropoffLocations([]);
          setStudentMenuItems([]);
          setVendorMenuItems([]);
          setVendorEarnings([]);
          setAvailableJobs([]);
          setRiderEarnings([]);
          setPayoutRequests([]);
          setNotifications([]);
          setManualTopupRequests([]);
          setAdminOps(snapshot);
        }
      } catch (error) {
        if (!ignore) {
          setStatus({
            type: "error",
            message: error instanceof Error ? error.message : "Failed to load app data",
          });
        }
      } finally {
        if (!ignore) {
          setLoadingApp(false);
        }
      }
    }

    loadAppData();

    return () => {
      ignore = true;
    };
  }, [sessionUserId]);

  async function refreshStudentData() {
    const nextOrders = await getOrdersForRole();
    const [
      nextWallet,
      nextVendors,
      nextDropoffLocations,
      nextNotifications,
      nextTopupRequests,
      nextIssues,
    ] = await Promise.all([
      getMyWallet(),
      getDirectoryOptions("vendors"),
      getDropoffLocations(),
      getMyNotifications(),
      getMyTopupTransactions(),
      getVisibleOrderIssues(),
    ]);
    const nextVendorId = preferredStudentVendorId(nextVendors, studentForm.vendor_profile_id);
    const nextMenuItems = nextVendorId
      ? await getVendorMenuItems(nextVendorId)
      : [];

    setOrders(nextOrders);
    setOrderIssues(nextIssues);
    setWallet(nextWallet);
    setVendors(nextVendors);
    setDropoffLocations(nextDropoffLocations);
    setStudentForm((current) => ({
      ...current,
      vendor_profile_id: nextVendorId,
    }));
    setStudentMenuItems(nextMenuItems.filter((item) => item.is_active));
    setVendorEarnings([]);
    setAvailableJobs([]);
    setRiderEarnings([]);
    setPayoutRequests([]);
    setNotifications(nextNotifications);
    setManualTopupRequests(nextTopupRequests);
    setAdminOps(null);

    return {
      wallet: nextWallet,
    };
  }

  async function refreshVendorData(profileOverride = profile) {
    if (!profileOverride) return;

    const nextOrders = profileOverride.vendor_is_approved ? await getOrdersForRole() : [];
    const [nextMenuItems, nextNotifications, nextVendorEarnings, nextPayoutRequests, nextIssues] = await Promise.all([
      getVendorMenuItems(profileOverride.id),
      getMyNotifications(),
      getMyVendorEarnings(),
      getMyPayoutRequests(),
      getVisibleOrderIssues(),
    ]);

    setOrders(nextOrders);
    setOrderIssues(nextIssues);
    setDropoffLocations([]);
    setVendorMenuItems(nextMenuItems);
    setVendorEarnings(nextVendorEarnings);
    setAvailableJobs([]);
    setRiderEarnings([]);
    setPayoutRequests(nextPayoutRequests);
    setNotifications(nextNotifications);
    setManualTopupRequests([]);
    setAdminOps(null);
  }

  async function refreshRiderOrders() {
    const nextOrders = await getOrdersForRole();
    setOrders(nextOrders);
    setAdminOps(null);
  }

  async function refreshRiderAvailableJobs(profileOverride = profile) {
    if (!profileOverride?.rider_is_verified || !profileOverride?.rider_is_online) {
      setAvailableJobs([]);
      setAdminOps(null);
      return;
    }

    const nextAvailableJobs = await getRiderAvailableJobs();
    setAvailableJobs(nextAvailableJobs);
    setAdminOps(null);
  }

  async function refreshRiderData(profileOverride = profile) {
    const [nextOrders, nextRiderEarnings, nextPayoutRequests, nextNotifications, nextIssues] = await Promise.all([
      getOrdersForRole(),
      getMyRiderEarnings(),
      getMyPayoutRequests(),
      getMyNotifications(),
      getVisibleOrderIssues(),
    ]);
    const nextAvailableJobs = profileOverride?.rider_is_verified && profileOverride?.rider_is_online
      ? await getRiderAvailableJobs()
      : [];

    setOrders(nextOrders);
    setOrderIssues(nextIssues);
    setDropoffLocations([]);
    setVendorEarnings([]);
    setAvailableJobs(nextAvailableJobs);
    setRiderEarnings(nextRiderEarnings);
    setPayoutRequests(nextPayoutRequests);
    setNotifications(nextNotifications);
    setManualTopupRequests([]);
    setAdminOps(null);
  }

  async function refreshRoleData() {
    if (!profile) return;

    await maybeRunSystemReconcile();
    const nextProfile = await getMyProfile();
    persistCachedRole(nextProfile);
    setProfile(nextProfile);

    if (nextProfile.role === "student") {
      await refreshStudentData();
      return;
    }

    if (nextProfile.role === "vendor") {
      await refreshVendorData(nextProfile);
      return;
    }

    if (nextProfile.role === "rider") {
      await refreshRiderData(nextProfile);
      return;
    }

    if (nextProfile.role === "admin") {
      const snapshot = await getAdminOpsSnapshot();
      setOrders([]);
      setWallet(null);
      setOrderIssues([]);
      setDropoffLocations([]);
      setVendorEarnings([]);
      setAvailableJobs([]);
      setRiderEarnings([]);
      setPayoutRequests([]);
      setNotifications([]);
      setManualTopupRequests([]);
      setAdminOps(snapshot);
    }
  }

  async function fetchActiveStudentMenuItems(vendorId) {
    if (!vendorId) {
      return [];
    }

    const nextMenuItems = await getVendorMenuItems(vendorId);
    return nextMenuItems.filter((item) => item.is_active);
  }

  async function handleStudentVendorChange(vendorId) {
    setStudentForm((current) => ({
      ...current,
      vendor_profile_id: vendorId,
    }));
    setStudentCart({});

    if (!vendorId) {
      setStudentMenuItems([]);
      return;
    }

    try {
      const nextMenuItems = await fetchActiveStudentMenuItems(vendorId);
      setStudentMenuItems(nextMenuItems);
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to load vendor menu",
      });
    }
  }

  async function handleReorder(order) {
    if (!order?.vendor_profile_id) {
      setStatus({
        type: "error",
        message: "This order can�t be reordered right now.",
      });
      return false;
    }

    try {
      const nextMenuItems = await fetchActiveStudentMenuItems(order.vendor_profile_id);
      const reorderSelection = buildReorderCart(order, nextMenuItems);

      if (reorderSelection.matchedCount === 0) {
        setStatus({
          type: "info",
          message: "That meal isn't available to reorder right now.",
        });
        return false;
      }

      const orderDropoffId = dropoffLocations.some((location) => location.id === order.dropoff_location_id)
        ? order.dropoff_location_id
        : "";

      setStudentMenuItems(nextMenuItems);
      setStudentCart(reorderSelection.cart);
      setStudentFirstEntryActive(false);
      setStudentOrderConfirmation(null);
      setStudentForm((current) => ({
        ...current,
        vendor_profile_id: order.vendor_profile_id,
        timing: "now",
        scheduled_for: "",
        dropoff_location_id: current.dropoff_location_id || orderDropoffId,
        dropoff_room_note: current.dropoff_room_note || order.dropoff_room_note || "",
      }));

      setStatus({
        type: reorderSelection.missingCount > 0 ? "info" : "success",
        message: reorderSelection.missingCount > 0
          ? "Some items from that meal are unavailable, so we added the ones you can still order."
          : "That meal is back in your bag.",
      });
      return true;
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Couldn't load that meal again.",
      });
      return false;
    }
  }

  useEffect(() => {
    if (!session || !profile || profile.role === "admin") return undefined;

    const channel = supabase
      .channel(`notifications-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `profile_id=eq.${profile.id}`,
        },
        () => {
          getMyNotifications()
            .then(setNotifications)
            .catch((error) => {
              setStatus({
                type: "error",
                message: error instanceof Error ? error.message : "Failed to refresh notifications",
              });
            });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, profile?.id, profile?.role, profile?.rider_is_verified, profile?.rider_is_online]);

  useEffect(() => {
    if (!session || !profile || profile.role !== "student") return undefined;

    const channel = supabase
      .channel(`student-orders-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `student_profile_id=eq.${profile.id}`,
        },
        () => {
          refreshStudentData().catch((error) => {
            setStatus({
              type: "error",
              message: error instanceof Error ? error.message : "Failed to refresh student orders",
            });
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, profile?.id, profile?.role, studentForm.vendor_profile_id]);

  useEffect(() => {
    if (!session || !profile || profile.role !== "student") return undefined;

    const url = new URL(window.location.href);
    const paystackTopup = url.searchParams.get("paystack_topup");
    const reference = url.searchParams.get("reference");

    if (paystackTopup !== "1" || !reference || reference === handledPaystackReference) {
      return undefined;
    }

    let cancelled = false;
    setHandledPaystackReference(reference);

    async function verifyReturnedTopup() {
      try {
        setActionPending(true);
        const previousBalance = Number(wallet?.available_balance_mc ?? 0);
        const result = await verifyPaystackTopup({ reference });
        if (cancelled) return;
        clearPendingIntent(PENDING_TOPUP_REQUEST_STORAGE_KEY, profile?.id ?? sessionUserId);
        const refreshed = await refreshStudentData();
        const nextBalance = Number(refreshed?.wallet?.available_balance_mc ?? previousBalance);
        const creditedAmount = Number(result?.credits_issued_mc ?? 0);
        setStatus({
          type: "success",
          message: `${formatGhs(creditedAmount)} added to your meal balance. Balance now ${formatGhs(nextBalance)}.`,
        });
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Failed to verify Paystack top-up";
        setStatus({
          type: "error",
          message: message.toLowerCase().includes("paystack")
            ? message
            : `Top-up was not confirmed yet, so your meal balance was not credited. ${blockedActionMessage(message, "Try verifying again from your latest top-up entry.")}`,
        });
      } finally {
        url.searchParams.delete("paystack_topup");
        url.searchParams.delete("reference");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        if (!cancelled) {
          setActionPending(false);
        }
      }
    }

    verifyReturnedTopup();

    return () => {
      cancelled = true;
    };
  }, [session, profile?.id, profile?.role, handledPaystackReference]);

  useEffect(() => {
    if (!session || !profile || profile.role !== "vendor") return undefined;

    const channel = supabase
      .channel(`vendor-orders-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `vendor_profile_id=eq.${profile.id}`,
        },
        () => {
          refreshVendorData().catch((error) => {
            setStatus({
              type: "error",
              message: error instanceof Error ? error.message : "Failed to refresh vendor orders",
            });
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, profile?.id, profile?.role]);

  useEffect(() => {
    if (!session || !profile || profile.role !== "rider") return undefined;

    const channel = supabase
      .channel(`rider-orders-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          const nextOrder = payload.new ?? {};
          const previousOrder = payload.old ?? {};
          const wasAvailable = previousOrder.status === "ready_for_pickup" && !previousOrder.rider_profile_id;
          const isAvailable = nextOrder.status === "ready_for_pickup" && !nextOrder.rider_profile_id;
          const riderWasAssigned = previousOrder.rider_profile_id === profile.id;
          const riderIsAssigned = nextOrder.rider_profile_id === profile.id;

          if (wasAvailable || isAvailable) {
            refreshRiderAvailableJobs().catch((error) => {
              setStatus({
                type: "error",
                message: error instanceof Error ? error.message : "Failed to refresh available jobs",
              });
            });
          }

          if (riderWasAssigned || riderIsAssigned) {
            refreshRiderOrders().catch((error) => {
              setStatus({
                type: "error",
                message: error instanceof Error ? error.message : "Failed to refresh active jobs",
              });
            });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, profile?.id, profile?.role]);

  async function handleSignIn({ email, password }) {
    const normalizedEmail = String(email ?? "").trim().toLowerCase();

    try {
      setAuthPending(true);
      setAuthError("");
      setAuthMessage("");
      setPendingVerificationEmail("");
      await signInWithPassword(email, password);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sign-in failed";

      if (isEmailVerificationPendingMessage(message)) {
        setPendingVerificationEmail(normalizedEmail);
        setAuthMessage("Please verify your email to continue.");
        setAuthError("");
      } else {
        setAuthError(message);
      }
    } finally {
      setAuthPending(false);
    }
  }

  async function handleSignUp({ email, password, role, full_name, business_name }) {
    const normalizedEmail = String(email ?? "").trim().toLowerCase();

    try {
      setAuthPending(true);
      setAuthError("");
      setAuthMessage("");
      setPendingVerificationEmail("");
      const result = await signUp({
        email,
        password,
        role,
        full_name,
        business_name,
        authRole: authRedirectRole(role),
      });

      if (!result.session) {
        setPendingVerificationEmail(normalizedEmail);
        setAuthMessage("Check your email to verify your account before continuing.");
      }
    } catch (error) {
      setAuthError(identityErrorMessage(error) || "Failed to create account");
    } finally {
      setAuthPending(false);
    }
  }

  async function handleRequestPasswordReset(email, roleOverride = null) {
    try {
      setAuthPending(true);
      setAuthError("");
      setAuthMessage("");
      await requestPasswordReset(email, { authRole: authRedirectRole(roleOverride) });
      setAuthMessage("If an account exists for that email, we have sent a password reset link.");
      return true;
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not send a password reset link");
      return false;
    } finally {
      setAuthPending(false);
    }
  }

  async function handleResendVerification(emailOverride, roleOverride = null) {
    const nextEmail = String(emailOverride ?? session?.user?.email ?? pendingVerificationEmail ?? "").trim().toLowerCase();

    if (!nextEmail) {
      if (session) {
        setStatus({
          type: "error",
          message: "Email address not available for verification resend.",
        });
      } else {
        setAuthError("Email address not available for verification resend.");
      }
      return false;
    }

    try {
      setVerificationPending(true);

      if (session) {
        setStatus(null);
      } else {
        setAuthError("");
      }

      await resendVerificationEmail(nextEmail, {
        authRole: authRedirectRole(roleOverride),
      });
      setPendingVerificationEmail(nextEmail);

      if (session) {
        setStatus({
          type: "success",
          message: `Verification email sent to ${nextEmail}.`,
        });
      } else {
        setAuthMessage(`Verification email sent to ${nextEmail}.`);
      }

      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not resend verification email";

      if (session) {
        setStatus({
          type: "error",
          message,
        });
      } else {
        setAuthError(message);
      }

      return false;
    } finally {
      setVerificationPending(false);
    }
  }

  useEffect(() => {
    if (!session || !profile?.role) {
      setPushEnabled(false);
      setPushToken("");
      return;
    }

    if (!isPushMessagingConfigured() || !isPushNotificationSupported()) {
      setPushEnabled(false);
      setPushToken("");
      return;
    }

    if (getPushPermissionState() !== "granted") {
      setPushEnabled(false);
      setPushToken("");
      return;
    }

    let cancelled = false;

    async function syncPushToken() {
      try {
        const installScope = currentRoleInstallScope(profile.role);
        const result = await getCurrentPushToken({ requestPermission: false });

        if (!result.token) {
          if (!cancelled) {
            setPushEnabled(false);
            setPushToken("");
          }
          return;
        }

        await upsertPushDeviceToken({
          role: profile.role,
          install_scope: installScope,
          fcm_token: result.token,
        });

        if (!cancelled) {
          setPushPermissionState(result.permission);
          setPushToken(result.token);
          setPushEnabled(true);
        }
      } catch {
        if (!cancelled) {
          setPushEnabled(false);
          setPushToken("");
        }
      }
    }

    syncPushToken();

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, profile?.role]);

  async function handleEnablePushNotifications() {
    if (!profile?.role) {
      return false;
    }

    try {
      setPushPending(true);
      const installScope = currentRoleInstallScope(profile.role);
      const result = await getCurrentPushToken({ requestPermission: true });

      if (!result.token) {
        setPushPermissionState(result.permission);
        setStatus({
          type: "info",
          message: result.permission === "denied"
            ? "Notifications are blocked in this browser."
            : "Notification permission was not granted.",
        });
        return false;
      }

      await upsertPushDeviceToken({
        role: profile.role,
        install_scope: installScope,
        fcm_token: result.token,
      });

      setPushPermissionState(result.permission);
      setPushToken(result.token);
      setPushEnabled(true);
      setStatus({
        type: "success",
        message: "Push notifications enabled for this device.",
      });
      return true;
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Could not enable push notifications",
      });
      return false;
    } finally {
      setPushPending(false);
    }
  }

  async function handleDisablePushNotifications() {
    if (!profile?.role) {
      return false;
    }

    try {
      setPushPending(true);
      await deleteCurrentPushToken().catch(() => false);
      await removePushDeviceToken(currentRoleInstallScope(profile.role));
      setPushToken("");
      setPushEnabled(false);
      setStatus({
        type: "success",
        message: "Push notifications disabled for this device.",
      });
      return true;
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Could not disable push notifications",
      });
      return false;
    } finally {
      setPushPending(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    clearCachedRole();

    if (roleAppBuild) {
      navigateTo("/");
      return;
    }
  }

  async function handleResetPassword(password) {
    try {
      setAuthPending(true);
      setAuthError("");
      await updateMyPassword(password);
      return true;
    } catch (error) {
      throw (error instanceof Error ? error : new Error("Failed to update password"));
    } finally {
      setAuthPending(false);
    }
  }

  async function handleReturnToSignIn() {
    try {
      if (session) {
        await signOut();
        clearCachedRole();
      }
    } finally {
      setAuthError("");
      setAuthMessage("");

      if (roleAppBuild) {
        navigateTo("/");
        return;
      }

      openStartGateway();
    }
  }

  async function handleAcceptTerms() {
    if (!beginActionLock()) {
      return;
    }

    try {
      const nextProfile = await acceptCurrentTerms();
      setProfile((current) => ({
        ...(current ?? {}),
        ...nextProfile,
      }));
      setTermsAcceptedChecked(false);
      setStatus({
        type: "success",
        message: "Terms accepted.",
      });
      if (pathname === "/terms") {
        navigateTo(webAppBuild ? "/start" : roleDashboardPath(nextProfile.role));
      }
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to accept terms",
      });
    } finally {
      endActionLock();
    }
  }

  async function runAction(work, successMessage) {
    if (!beginActionLock()) {
      return null;
    }

    try {
      const result = await work();
      await refreshRoleData();
      setStatus({
        type: "success",
        message: successMessage,
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const normalizedMessage = message.toLowerCase();

      if (
        normalizedMessage.includes("current status is")
        || normalizedMessage.includes("must be handled through its dedicated workflow")
      ) {
        await refreshRoleData().catch(() => { });
      }

      setStatus({
        type: "error",
        message: blockedActionMessage(message, "Action failed"),
      });
      return null;
    } finally {
      endActionLock();
    }
  }

  function requireVerifiedEmailForAction(message) {
    if (isEmailVerifiedUser(session?.user)) {
      return true;
    }

    setStatus({
      type: "error",
      message,
    });
    return false;
  }

  async function handlePlaceOrder() {
    if (!requireVerifiedEmailForAction("Please verify your email to place orders.")) {
      return;
    }

    if (!studentForm.vendor_profile_id) {
      setStatus({
        type: "error",
        message: "Choose a vendor before placing an order.",
      });
      return;
    }

    const items = studentMenuItems
      .filter((item) => (studentCart[item.id] ?? 0) > 0)
      .map((item) => ({
        menu_item_id: item.id,
        quantity: studentCart[item.id],
      }));

    if (items.length === 0) {
      setStatus({
        type: "error",
        message: "Choose at least one menu item before placing an order.",
      });
      return;
    }

    if (studentForm.timing === "later" && !studentForm.scheduled_for) {
      setStatus({
        type: "error",
        message: "Choose a future time before placing a scheduled order.",
      });
      return;
    }

    const selectedVendor = vendors.find((vendor) => vendor.id === studentForm.vendor_profile_id) ?? null;

    if (selectedVendor?.is_open === false) {
      setStatus({
        type: "error",
        message: "This vendor is temporarily closed right now. Please choose another kitchen or come back shortly.",
      });
      return;
    }

    const selectedDropoffLocation = dropoffLocations.find((location) => location.id === studentForm.dropoff_location_id) ?? null;

    if (!selectedDropoffLocation) {
      setStatus({
        type: "error",
        message: "Choose a campus drop-off point before placing this order.",
      });
      return;
    }

    const totalAmountMc = getStudentOrderTotal(studentMenuItems, studentCart, DEFAULT_DELIVERY_FEE_MC);
    const availableBalanceMc = Number(wallet?.available_balance_mc ?? 0);
    const scheduledForIso = studentForm.timing === "later"
      ? toIsoStringFromDatetimeLocal(studentForm.scheduled_for)
      : null;
    const normalizedRoomNote = studentForm.dropoff_room_note.trim() || null;
    const minimumScheduledTime = Date.now() + (SCHEDULE_ORDER_LEAD_TIME_MINUTES * 60 * 1000);

    if (studentForm.timing === "later" && !scheduledForIso) {
      setStatus({
        type: "error",
        message: "Choose a valid scheduled time before placing this order.",
      });
      return;
    }

    if (scheduledForIso && new Date(scheduledForIso).getTime() <= Date.now()) {
      setStatus({
        type: "error",
        message: "Scheduled orders must use a future time.",
      });
      return;
    }

    if (scheduledForIso && new Date(scheduledForIso).getTime() < minimumScheduledTime) {
      setStatus({
        type: "error",
        message: `Scheduled orders must be at least ${SCHEDULE_ORDER_LEAD_TIME_MINUTES} minutes from now.`,
      });
      return;
    }

    if (totalAmountMc > availableBalanceMc) {
      setStatus({
        type: "error",
        message: `Insufficient meal balance. Available: ${formatGhs(availableBalanceMc)}. Order total: ${formatGhs(totalAmountMc)}.`,
      });
      return;
    }

    let result = null;
    const pendingIntent = getOrCreatePendingIntent(PENDING_ORDER_REQUEST_STORAGE_KEY, {
      profileId: profile?.id ?? sessionUserId,
      fingerprint: buildOrderRequestFingerprint({
        profileId: profile?.id ?? sessionUserId,
        vendorProfileId: studentForm.vendor_profile_id,
        items,
        deliveryFeeMc: DEFAULT_DELIVERY_FEE_MC,
        scheduledForIso,
        dropoffLocationId: selectedDropoffLocation.id,
        dropoffRoomNote: normalizedRoomNote,
      }),
      ttlMs: PENDING_ORDER_INTENT_TTL_MS,
    });

    if (!beginActionLock()) {
      return;
    }

    try {
      result = await placeOrder({
        vendor_profile_id: studentForm.vendor_profile_id,
        items,
        delivery_fee_mc: DEFAULT_DELIVERY_FEE_MC,
        scheduled_for: scheduledForIso,
        dropoff_location_id: selectedDropoffLocation.id,
        dropoff_room_note: normalizedRoomNote,
        metadata: {
          client_request_key: pendingIntent.client_request_key,
        },
      });
      clearPendingIntent(PENDING_ORDER_REQUEST_STORAGE_KEY, profile?.id ?? sessionUserId);
      await refreshRoleData();
      setStatus(null);
      setStudentOrderConfirmation({
        orderId: result?.order_id ?? result?.id ?? null,
        scheduled: Boolean(scheduledForIso),
        amountMc: totalAmountMc,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Action failed";

      if (message.toLowerCase().includes("insufficient available balance")) {
        clearPendingIntent(PENDING_ORDER_REQUEST_STORAGE_KEY, profile?.id ?? sessionUserId);
        setStatus({
          type: "error",
          message: `Insufficient meal balance. Available: ${formatGhs(availableBalanceMc)}. Order total: ${formatGhs(totalAmountMc)}.`,
        });
      } else {
        if (!isConnectionIssueMessage(message)) {
          clearPendingIntent(PENDING_ORDER_REQUEST_STORAGE_KEY, profile?.id ?? sessionUserId);
        }
        setStatus({
          type: "error",
          message: blockedActionMessage(message, "Order could not be completed."),
        });
      }
    } finally {
      endActionLock();
    }

    if (result) {
      setStudentCart({});
      setStudentForm((current) => ({
        ...current,
        timing: "now",
        scheduled_for: "",
        dropoff_location_id: "",
        dropoff_room_note: "",
      }));
    }
  }

  async function handleTransition(orderId, nextStatus) {
    const result = await runAction(
      async () => transitionOrder({
        order_id: orderId,
        next_status: nextStatus,
      }),
      transitionSuccessMessage(nextStatus),
    );

    if (result?.delivery_pin) {
      setPins((current) => ({
        ...current,
        generated: {
          ...current.generated,
          [orderId]: result.delivery_pin,
        },
        entered: {
          ...current.entered,
          [orderId]: result.delivery_pin,
        },
      }));
      setStatus({
        type: "success",
        message: `Delivery started. Ask the student for this PIN at handoff: ${result.delivery_pin}`,
      });
    }
  }

  async function handleConfirmPickup(orderId, orderCode) {
    const normalizedOrderCode = String(orderCode ?? "").trim().toUpperCase();
    const knownOrders = [...orders, ...availableJobs];

    if (!/^CBX-\d{6}$/.test(normalizedOrderCode)) {
      setStatus({
        type: "error",
        message: "Incorrect package code. Check the package label and try again.",
      });
      return;
    }

    const matchedOrder = knownOrders.find((order) => order.order_code === normalizedOrderCode);

    if (matchedOrder && matchedOrder.id !== orderId) {
      setStatus({
        type: "error",
        message: "This code belongs to another order. Check the package label and try again.",
      });
      return;
    }

    if (!beginActionLock()) {
      return;
    }

    try {
      await confirmOrderPickup({
        order_id: orderId,
        order_code: normalizedOrderCode,
      });
      await refreshRoleData();
      setStatus({
        type: "success",
        message: "Pickup confirmed. Match this same code on the package before you leave the vendor.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const normalizedMessage = message.toLowerCase();

      if (
        normalizedMessage.includes("current status is picked_up")
        || normalizedMessage.includes("current status is in_transit")
        || normalizedMessage.includes("current status is delivered")
      ) {
        await refreshRoleData().catch(() => { });
        setStatus({
          type: "info",
          message: "Pickup was already confirmed for this order.",
        });
        return;
      }

      setStatus({
        type: "error",
        message: pickupActionMessage(
          message,
          orderId,
          normalizedOrderCode,
          knownOrders,
        ),
      });
    } finally {
      endActionLock();
    }
  }

  async function handleCancelScheduledOrder(orderId) {
    await runAction(
      async () => transitionOrder({
        order_id: orderId,
        next_status: "cancelled",
      }),
      "Order cancelled and reserved credits released.",
    );
  }

  async function handleClaimJob(orderId) {
    await runAction(
      async () => claimRiderJob({
        order_id: orderId,
      }),
      "Job accepted. Go to the vendor, tap I've arrived, and confirm pickup with the package code.",
    );
  }

  async function handleRequestRiderPayout(requestedAmountGhs) {
    if (!requireVerifiedEmailForAction("Please verify your email before requesting a payout.")) {
      return;
    }

    if (!Number.isFinite(requestedAmountGhs) || requestedAmountGhs <= 0) {
      setStatus({
        type: "error",
        message: "No payout amount is available yet.",
      });
      return;
    }

    await runAction(
      async () => requestRiderPayout({
        requested_amount_ghs: Number(requestedAmountGhs.toFixed(2)),
      }),
      "Payout request submitted.",
    );
  }

  async function handleRequestVendorPayout(requestedAmountGhs) {
    if (!requireVerifiedEmailForAction("Please verify your email before requesting a payout.")) {
      return;
    }

    if (!Number.isFinite(requestedAmountGhs) || requestedAmountGhs <= 0) {
      setStatus({
        type: "error",
        message: "No payout amount is available yet.",
      });
      return;
    }

    await runAction(
      async () => requestVendorPayout({
        requested_amount_ghs: Number(requestedAmountGhs.toFixed(2)),
      }),
      "Payout request submitted.",
    );
  }

  async function handleToggleVendorOpen() {
    const nextOpenState = !profile?.vendor_is_open;

    await runAction(
      async () => setVendorOpenState({ is_open: nextOpenState }),
      nextOpenState
        ? "Store reopened. Students can place new orders again."
        : "Store closed. New student orders are paused.",
    );
  }

  async function handleToggleRiderOnline() {
    const nextOnlineState = !profile?.rider_is_online;

    await runAction(
      async () => setRiderOnlineState({
        is_online: nextOnlineState,
      }),
      nextOnlineState ? "You are now online for jobs." : "You are now offline.",
    );
  }

  async function handleConfirmDelivery(orderId) {
    const pin = (pins.entered[orderId] ?? pins.generated[orderId] ?? "").trim();

    if (!/^\d{6}$/.test(pin)) {
      setStatus({
        type: "error",
        message: "Enter the 6-digit delivery PIN before confirming delivery.",
      });
      return;
    }

    let result = null;

    if (!beginActionLock()) {
      return;
    }

    try {
      result = await confirmDelivery({
        order_id: orderId,
        delivery_pin: pin,
      });
      await refreshRoleData();
      setStatus({
        type: "success",
        message: "Order completed. The student's payment was captured and your earnings were created.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const normalizedMessage = message.toLowerCase();

      if (normalizedMessage.includes("current status is delivered")) {
        await refreshRoleData().catch(() => { });
        setStatus({
          type: "info",
          message: "Delivery was already confirmed for this order.",
        });
      } else {
        setStatus({
          type: "error",
          message: blockedActionMessage(message, "Delivery could not be confirmed."),
        });
      }
    } finally {
      endActionLock();
    }

    if (result) {
      setPins((current) => ({
        generated: {
          ...current.generated,
          [orderId]: "",
        },
        entered: {
          ...current.entered,
          [orderId]: "",
        },
      }));
    }
  }

  async function handleMarkEarningsAvailable(orderId) {
    await runAction(
      async () => markOrderEarningsAvailable({
        order_id: orderId,
      }),
      "Earnings marked available.",
    );
  }

  async function handleRequestManualTopup() {
    const amountGhs = Number(manualTopupForm.amount_ghs);

    if (!Number.isInteger(amountGhs) || amountGhs <= 0) {
      setStatus({
        type: "error",
        message: "Enter a whole-number top-up amount greater than zero.",
      });
      return;
    }

    if (!beginActionLock()) {
      return;
    }

    try {
      const profileId = profile?.id ?? sessionUserId;
      const callbackUrl = new URL(window.location.href);
      callbackUrl.searchParams.set("paystack_topup", "1");
      callbackUrl.searchParams.delete("reference");
      const pendingIntent = getOrCreatePendingIntent(PENDING_TOPUP_REQUEST_STORAGE_KEY, {
        profileId,
        fingerprint: buildTopupRequestFingerprint(profileId, amountGhs),
        ttlMs: PENDING_TOPUP_INTENT_TTL_MS,
      });

      const result = await initializePaystackTopup({
        amount_ghs: amountGhs,
        callback_url: callbackUrl.toString(),
        client_request_key: pendingIntent.client_request_key,
      });

      if (!result?.authorization_url) {
        throw new Error("Paystack checkout URL was not returned");
      }

      writeStoredIntent(PENDING_TOPUP_REQUEST_STORAGE_KEY, {
        ...pendingIntent,
        reference: result.reference ?? null,
      });

      setStatus({
        type: "info",
        message: `Redirecting to Paystack. Complete the payment and we will add the verified amount to your meal balance when you return.`,
      });

      window.location.assign(result.authorization_url);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";

      if (!isConnectionIssueMessage(message)) {
        clearPendingIntent(PENDING_TOPUP_REQUEST_STORAGE_KEY, profile?.id ?? sessionUserId);
      }

      setStatus({
        type: "error",
        message: blockedActionMessage(
          message,
          "Failed to start Paystack top-up. No payment was created.",
        ),
      });
      endActionLock();
    }
  }

  async function handleApproveManualTopup(paymentTransactionId) {
    await runAction(
      async () => approveManualTopup({
        payment_transaction_id: paymentTransactionId,
      }),
      "Top-up request approved and wallet credited.",
    );
  }

  async function handleRejectManualTopup(paymentTransactionId) {
    await runAction(
      async () => rejectManualTopup({
        payment_transaction_id: paymentTransactionId,
      }),
      "Top-up request rejected.",
    );
  }

  async function handleAdminFlagOrder(orderId, needsAttention) {
    await runAction(
      async () => adminFlagOrderAttention({
        order_id: orderId,
        needs_attention: needsAttention,
      }),
      needsAttention ? "Order flagged for admin attention." : "Order attention flag cleared.",
    );
  }

  async function handleAdminReleaseRiderClaim(orderId, note = "") {
    await runAction(
      async () => adminReleaseRiderClaim({
        order_id: orderId,
        note: note?.trim() || null,
      }),
      "Rider claim released. Order is claimable again.",
    );
  }

  async function handleAdminAssignRider(orderId, riderProfileId, note, currentRiderId = null) {
    if (!riderProfileId) {
      setStatus({
        type: "error",
        message: "Choose a rider before assigning this order.",
      });
      return;
    }

    if (!beginActionLock()) {
      return;
    }

    let releasedExistingClaim = false;

    try {
      if (currentRiderId) {
        await adminReleaseRiderClaim({
          order_id: orderId,
          note: note?.trim() || null,
        });
        releasedExistingClaim = true;
      }

      await assignRider({
        order_id: orderId,
        rider_profile_id: riderProfileId,
        note: note?.trim() || null,
        metadata: currentRiderId
          ? {
            reassigned_by_admin: true,
            previous_rider_profile_id: currentRiderId,
          }
          : {
            assigned_by_admin: true,
          },
      });
      await refreshRoleData();
      setStatus({
        type: "success",
        message: currentRiderId ? "Rider reassigned." : "Rider assigned.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setStatus({
        type: "error",
        message: releasedExistingClaim
          ? `Previous rider was released. ${blockedActionMessage(message, "Order is back in the ready queue.")}`
          : blockedActionMessage(message, "Unable to assign rider."),
      });
    } finally {
      endActionLock();
    }
  }

  async function handleAdminCancelStuckOrder(orderId, note = "") {
    await runAction(
      async () => adminCancelStuckOrder({
        order_id: orderId,
        note: note?.trim() || null,
      }),
      "Order cancelled.",
    );
  }

  async function handleAdminOverrideOrderStatus(orderId, nextStatus, note = "") {
    await runAction(
      async () => adminOverrideOrderStatus({
        order_id: orderId,
        next_status: nextStatus,
        note: note?.trim() || null,
        reason: "admin_manual_intervention",
        metadata: {
          admin_override: true,
        },
      }),
      `Admin override applied. ${transitionSuccessMessage(nextStatus)}`,
    );
  }

  async function handleAdminSetVendorApproval(vendorProfileId, isApproved) {
    await runAction(
      async () => adminSetVendorApproval({
        vendor_profile_id: vendorProfileId,
        is_approved: isApproved,
      }),
      isApproved ? "Vendor approved." : "Vendor rejected.",
    );
  }

  async function handleAdminReviewVendorApplication(applicationId, nextStatus, note = "") {
    await runAction(
      async () => adminReviewVendorApplication({
        application_id: applicationId,
        status: nextStatus,
        note: note?.trim() || null,
      }),
      nextStatus === "approved"
        ? "Vendor application approved."
        : nextStatus === "action_needed"
          ? "Vendor application marked as action needed."
          : "Vendor application rejected.",
    );
  }

  async function handleAdminSetRiderVerification(riderProfileId, isVerified) {
    await runAction(
      async () => adminSetRiderVerification({
        rider_profile_id: riderProfileId,
        is_verified: isVerified,
      }),
      isVerified ? "Rider verified." : "Rider rejected.",
    );
  }

  async function handleAdminSetVendorCapacity(vendorProfileId, maxActiveOrders) {
    await runAction(
      async () => adminSetVendorCapacity({
        vendor_profile_id: vendorProfileId,
        max_active_orders: maxActiveOrders,
      }),
      "Vendor capacity updated.",
    );
  }

  async function handleAdminSetRiderCapacity(riderProfileId, maxActiveOrders) {
    await runAction(
      async () => adminSetRiderCapacity({
        rider_profile_id: riderProfileId,
        max_active_orders: maxActiveOrders,
      }),
      "Rider capacity updated.",
    );
  }

  async function handleAdminUpdateOperationalSettings(settings) {
    await runAction(
      async () => adminUpdateOperationalSettings({
        max_orders_per_vendor: Number(settings.max_orders_per_vendor),
        max_batch_size: Number(settings.max_batch_size),
        rider_job_limit: Number(settings.rider_job_limit),
      }),
      "Operational controls updated.",
    );
  }

  async function handleAdminApprovePayout(payoutRequestId, adminNote) {
    await runAction(
      async () => adminApprovePayout({
        payout_request_id: payoutRequestId,
        admin_note: adminNote || null,
      }),
      "Payout request approved.",
    );
  }

  async function handleAdminRejectPayout(payoutRequestId, adminNote) {
    await runAction(
      async () => adminRejectPayout({
        payout_request_id: payoutRequestId,
        admin_note: adminNote || null,
      }),
      "Payout request rejected.",
    );
  }

  async function handleAdminMarkPayoutPaid(payoutRequestId, payoutReference, adminNote) {
    await runAction(
      async () => adminMarkPayoutPaid({
        payout_request_id: payoutRequestId,
        payout_reference: payoutReference || null,
        admin_note: adminNote || null,
      }),
      "Payout marked paid.",
    );
  }

  async function handleCreateMenuItem() {
    if (!profile || profile.role !== "vendor") return;

    const trimmedName = vendorMenuForm.name.trim();
    const numericPrice = Number(vendorMenuForm.price_mc);

    if (!trimmedName) {
      setStatus({
        type: "error",
        message: "Enter a menu item name first.",
      });
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setStatus({
        type: "error",
        message: "Enter a price greater than zero.",
      });
      return;
    }

    const createResult = await runAction(
      async () => {
        const nextItem = await createVendorMenuItem({
          vendor_profile_id: profile.id,
          name: trimmedName,
          description: vendorMenuForm.description.trim() || null,
          price_mc: numericPrice,
        });

        let imageError = null;

        if (vendorMenuForm.imageFile) {
          try {
            const uploadedImage = await uploadVendorMenuItemImage(nextItem.id, vendorMenuForm.imageFile);
            await updateVendorMenuItem(nextItem.id, {
              image_url: uploadedImage.publicUrl,
            });
          } catch (error) {
            imageError = error instanceof Error ? error.message : "Image upload failed.";
          }
        }

        return { nextItem, imageError };
      },
      "Menu item added.",
    );

    if (createResult?.nextItem) {
      setVendorMenuForm(EMPTY_VENDOR_MENU_FORM);

      if (createResult.imageError) {
        setStatus({
          type: "error",
          message: `Menu item added, but the image could not be uploaded: ${createResult.imageError}`,
        });
      } else if (vendorMenuForm.imageFile) {
        setStatus({
          type: "success",
          message: "Menu item and image added.",
        });
      }
    }
  }

  async function handleToggleMenuItem(itemId, isActive) {
    await runAction(
      async () => updateVendorMenuItem(itemId, {
        is_active: isActive,
      }),
      isActive ? "Menu item enabled." : "Menu item disabled.",
    );
  }

  async function handleUpdateMenuItem(itemId, values) {
    const trimmedName = String(values.name ?? "").trim();
    const numericPrice = Number(values.price_mc);
    const existingItem = vendorMenuItems.find((item) => item.id === itemId) ?? null;

    if (!trimmedName) {
      setStatus({
        type: "error",
        message: "Item name is required.",
      });
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setStatus({
        type: "error",
        message: "Item price must be greater than zero.",
      });
      return;
    }

    const updateResult = await runAction(
      async () => {
        const nextValues = {
          name: trimmedName,
          description: String(values.description ?? "").trim() || null,
          price_mc: numericPrice,
        };
        let imageState = null;

        await updateVendorMenuItem(itemId, nextValues);

        if (values.imageFile) {
          try {
            const uploadedImage = await uploadVendorMenuItemImage(itemId, values.imageFile, existingItem?.image_url ?? null);
            await updateVendorMenuItem(itemId, {
              image_url: uploadedImage.publicUrl,
            });
            imageState = "updated";
          } catch (error) {
            imageState = {
              kind: "error",
              message: error instanceof Error ? error.message : "Image upload failed.",
            };
          }
        } else if (!values.image_url && existingItem?.image_url) {
          await removeVendorMenuItemImage(existingItem.image_url);
          await updateVendorMenuItem(itemId, {
            image_url: null,
          });
          imageState = "removed";
        }

        return { imageState };
      },
      "Menu item updated.",
    );

    if (updateResult?.imageState === "updated") {
      setStatus({
        type: "success",
        message: "Menu item photo updated.",
      });
    } else if (updateResult?.imageState === "removed") {
      setStatus({
        type: "success",
        message: "Menu item photo removed.",
      });
    } else if (updateResult?.imageState?.kind === "error") {
      setStatus({
        type: "error",
        message: `Menu item details saved, but the image could not be uploaded: ${updateResult.imageState.message}`,
      });
    }
  }

  async function handleMarkNotificationRead(notificationId) {
    try {
      await markNotificationRead(notificationId);
      const nextNotifications = await getMyNotifications();
      setNotifications(nextNotifications);
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to mark notification as read",
      });
    }
  }

  async function handleMarkAllNotificationsRead() {
    try {
      await markAllNotificationsRead();
      const nextNotifications = await getMyNotifications();
      setNotifications(nextNotifications);
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to mark notifications as read",
      });
    }
  }

  async function handleCompleteOnboarding(values) {
    try {
      setOnboardingPending(true);
      setAuthError("");

      const payload = profile?.role === "vendor"
        ? {
          full_name: values.business_name.trim(),
          username: values.username,
          business_name: values.business_name.trim(),
          business_description: values.business_description.trim() || null,
          phone: values.phone.trim(),
          campus: values.campus.trim(),
          hall_residence: null,
        }
        : {
          full_name: values.full_name.trim(),
          username: values.username,
          business_name: null,
          business_description: null,
          phone: values.phone.trim(),
          campus: values.campus.trim(),
          hall_residence: profile?.role === "student" ? values.hall_residence.trim() || null : null,
        };

      await completeOnboarding(payload);
      await refreshRoleData();
      const nextProfile = await getMyProfile();
      setProfile(nextProfile);
      setStartGatewayTask(null);
      const nextGatewayState = resolveGatewayRoleState({
        session,
        profile: nextProfile,
      });
      setStatus({
        type: "success",
        message: nextGatewayState.kind === "pending_approval"
          ? "Profile saved. Your account is now awaiting approval."
          : nextGatewayState.kind === "needs_action"
            ? "Profile updated. Your account still needs admin review."
            : "Profile ready. Welcome to ChopBox.",
      });
    } catch (error) {
      setAuthError(identityErrorMessage(error) || "Failed to save profile");
    } finally {
      setOnboardingPending(false);
    }
  }

  async function refreshProfileSnapshot() {
    const nextProfile = await getMyProfile();
    setProfile(nextProfile);
    return nextProfile;
  }

  async function handleSaveProfileUsername(username) {
    try {
      setProfilePending(true);
      await updateMyProfile({ username });
      await refreshProfileSnapshot();
      setStatus({
        type: "success",
        message: "Username updated.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: identityErrorMessage(error) || "Failed to update username",
      });
    } finally {
      setProfilePending(false);
    }
  }

  async function handleUploadProfileAvatar(file) {
    try {
      setProfilePending(true);
      const result = await uploadMyAvatar(file);
      await updateMyProfile({ avatar_url: result.publicUrl });
      await refreshProfileSnapshot();
      setStatus({
        type: "success",
        message: "Profile photo updated.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to update profile photo",
      });
    } finally {
      setProfilePending(false);
    }
  }

  async function handleRemoveProfileAvatar() {
    try {
      setProfilePending(true);
      await updateMyProfile({ avatar_url: null });
      await refreshProfileSnapshot();
      setStatus({
        type: "success",
        message: "Profile photo removed.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to remove profile photo",
      });
    } finally {
      setProfilePending(false);
    }
  }

  async function handleSaveNotificationPreferences(preferences) {
    try {
      setProfilePending(true);
      await updateMyProfile({ notification_preferences: preferences });
      await refreshProfileSnapshot();
      setStatus({
        type: "success",
        message: "Notification preferences updated.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to update notification preferences",
      });
    } finally {
      setProfilePending(false);
    }
  }

  async function handleChangePassword(password) {
    try {
      setProfilePending(true);
      await updateMyPassword(password);
      setStatus({
        type: "success",
        message: "Password updated.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to update password",
      });
    } finally {
      setProfilePending(false);
    }
  }

  async function handleReportOrderIssue(orderId, issueType, description) {
    return runAction(
      async () => reportOrderIssue({
        order_id: orderId,
        issue_type: issueType,
        description: description || null,
      }),
      "Issue reported. Admin will review it.",
    );
  }

  async function handleAdminUpdateOrderIssue(issueId, statusValue, resolutionNote) {
    const nextStatusLabel = statusValue === "in_review"
      ? "Issue marked in review."
      : statusValue === "resolved"
        ? "Issue resolved."
        : statusValue === "rejected"
          ? "Issue rejected."
          : "Issue updated.";

    return runAction(
      async () => adminUpdateOrderIssue({
        issue_id: issueId,
        status: statusValue,
        resolution_note: resolutionNote || null,
      }),
      nextStatusLabel,
    );
  }

  if (pathname === "/auth/callback") {
    return (
      <Suspense fallback={<FullScreenLoader message="Loading sign-in..." />}>
        <AuthCallback onResolved={() => syncLocationState()} />
      </Suspense>
    );
  }

  if (pathname === "/reset-password") {
    return (
      <Suspense fallback={<FullScreenLoader message="Loading password reset..." />}>
        <ResetPasswordPage
          pending={authPending}
          onResetPassword={handleResetPassword}
          onReturnToSignIn={handleReturnToSignIn}
        />
      </Suspense>
    );
  }

  if (loadingApp && !session) {
    return <FullScreenLoader message="Loading..." />;
  }

  if (pathname === "/terms") {
    if (session && (loadingApp || !profile)) {
      return <FullScreenLoader message="Loading terms..." />;
    }

    return (
      <Suspense fallback={<FullScreenLoader message="Loading terms..." />}>
        <TermsPage
          isAuthenticated={Boolean(session)}
          canAccept={Boolean(profile) && !hasAcceptedCurrentTerms(profile)}
          accepted={Boolean(profile) && hasAcceptedCurrentTerms(profile)}
          pending={actionPending}
          acceptanceChecked={termsAcceptedChecked}
          onAcceptanceCheckedChange={setTermsAcceptedChecked}
          onAccept={handleAcceptTerms}
          onBack={() => {
            if (session) {
              navigateTo(webAppBuild ? buildStartPath(profile?.role ?? gatewayRole) : roleDashboardPath(profile?.role));
              return;
            }

            const termsRole = new URLSearchParams(locationSearch).get("role");
            if (webAppBuild && termsRole) {
              navigateTo(buildStartPath(termsRole));
              return;
            }

            navigateTo("/");
          }}
        />
      </Suspense>
    );
  }

  if (routeRedirect && pathname !== routeRedirect) {
    return <FullScreenLoader message={session && pathname === "/start" ? "Opening your portal..." : "Redirecting..."} />;
  }

  const PUBLIC_ROUTES = ["/", "/why-chopbox", "/how-it-works", "/vendors/apply", "/vendors/status"];

  // 1. Web App Build Rendering
  if (webAppBuild) {
    if (PUBLIC_ROUTES.includes(pathname)) {
      return (
        <Suspense fallback={<FullScreenLoader message="Loading..." />}>
          <PublicShell isAuthenticated={Boolean(session)} pathname={pathname} onNavigate={navigateTo}>
            {pathname === "/" && (
              <Suspense fallback={<FullScreenLoader message="Loading ChopBox..." />}>
                <PublicLandingPage
                  variant="home"
                  isAuthenticated={Boolean(session)}
                  onPrimaryAction={() => {
                    if (session && profile?.role && openRoleApp(profile.role, "/")) {
                      return; // Signed-in with known role: go directly to role app
                    }
                    openStartGateway("student");
                  }}
                  onNavigate={navigateTo}
                  onSecondaryAction={() => navigateTo("/vendors/apply")}
                  onTertiaryAction={() => navigateTo("/rider")}
                />
              </Suspense>
            )}

            {pathname === "/why-chopbox" && (
              <Suspense fallback={<FullScreenLoader message="Loading Why ChopBox." />}>
                <WhyChopBox onNavigate={navigateTo} />
              </Suspense>
            )}

            {pathname === "/how-it-works" && (
              <Suspense fallback={<FullScreenLoader message="Loading ChopBox..." />}>
                <PublicProcessPage onBackHome={() => navigateTo("/")} onOpenAuth={() => openStartGateway("student")} />
              </Suspense>
            )}

            {pathname === "/vendors/apply" && (
              <Suspense fallback={<FullScreenLoader message="Loading vendor application..." />}>
                <PublicVendorApplicationPage
                  mode="apply"
                  onBackHome={() => navigateTo("/")}
                  onOpenStatus={() => navigateTo("/vendors/status")}
                  onOpenApplicationForm={() => navigateTo("/vendors/apply")}
                  onOpenVendorAuth={() => openStartGateway("vendor")}
                  isAuthenticated={Boolean(session)}
                  onNavigate={navigateTo}
                />
              </Suspense>
            )}

            {pathname === "/vendors/status" && (
              <Suspense fallback={<FullScreenLoader message="Loading application status..." />}>
                <PublicVendorApplicationPage
                  mode="status"
                  onBackHome={() => navigateTo("/")}
                  onOpenStatus={() => navigateTo("/vendors/status")}
                  onOpenApplicationForm={() => navigateTo("/vendors/apply")}
                  onOpenVendorAuth={() => openStartGateway("vendor")}
                  isAuthenticated={Boolean(session)}
                />
              </Suspense>
            )}
          </PublicShell>
        </Suspense>
      );
    }

    if (!session) {
      if (pathname === "/start" && !storyIntroSeen) {
        return (
          <Suspense fallback={<FullScreenLoader message="Loading intro..." />}>
            <MicroStoryIntro onDone={completeStoryIntro} />
          </Suspense>
        );
      }

      if (pathname === "/start") {
        return (
          <Suspense fallback={<FullScreenLoader message="Loading start..." />}>
            <StartLauncherScreen
              selectedRole={gatewayRole}
              onSelectRole={(role) => {
                setAuthError("");
                navigateTo(buildStartPath(role));
              }}
              onContinue={() => {
                setAuthError("");
                setAuthMessage("");
                setPendingVerificationEmail("");

                if (!openRoleApp(gatewayRole, "/")) {
                  setAuthError(`The ${getAppRoleLabel(gatewayRole).toLowerCase()} portal is not available right now.`);
                }
              }}
              onBackHome={() => navigateTo("/")}
              onOpenTerms={() => navigateTo(buildTermsPath(gatewayRole))}
              error={authError}
            />
          </Suspense>
        );
      }

      return (
        <Suspense fallback={<FullScreenLoader message="Loading sign-in..." />}>
          <AuthScreen
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onRequestPasswordReset={handleRequestPasswordReset}
            onResendVerification={handleResendVerification}
            onOpenTerms={() => navigateTo("/terms")}
            pending={authPending}
            verificationPending={verificationPending}
            error={authError}
            message={authMessage}
            verificationEmail={pendingVerificationEmail}
            preferredRole={pathname === "/start"
              ? gatewayRole
              : resolvePreferredStartRole({
                pathname,
                preferredRole: null,
                isStandalone: standaloneDisplayMode,
              })}
            lockedRole={null}
            showRoleGateway={pathname === "/start"}
            allowSignup={true}
            authContextLabel="Choose your account to continue"
          />
        </Suspense>
      );
    }

    // Hard redirect gate for signed-in users on /start.
    // If the user is fully active, redirect immediately without rendering.
    // Uses window.location.replace so /start never enters browser history.
    if (pathname === "/start" && session) {
      if (profile?.role) {
        const targetRoleUrl = getRoleAppUrl(profile.role, "/");
        if (
          targetRoleUrl &&
          profile.onboarding_completed_at &&
          hasAcceptedCurrentTerms(profile) &&
          gatewayState.kind !== "onboarding_incomplete" &&
          gatewayState.kind !== "needs_action"
        ) {
          window.location.replace(targetRoleUrl);
          return null;
        }
      }

      // Profile still loading — show minimal branded loader
      if (loadingApp || !profile) {
        return <FullScreenLoader message="Opening your portal..." />;
      }

      // Fall through to full gateway rendering (onboarding, terms, etc.)
    }

    if (loadingApp || !profile) {
      return <FullScreenLoader message="Loading your ChopBox account..." />;
    }

    if (pathname === "/start") {
      if (
        startGatewayTask === "onboarding" &&
        (gatewayState.kind === "onboarding_incomplete" || gatewayState.kind === "needs_action")
      ) {
        return (
          <Suspense fallback={<FullScreenLoader message="Loading onboarding..." />}>
            <OnboardingScreen
              profile={profile}
              pending={onboardingPending}
              error={authError}
              onComplete={handleCompleteOnboarding}
              mode={gatewayState.kind === "needs_action" ? "needs_action" : "resume"}
              reviewNote={gatewayState.reviewNote}
              onBack={() => setStartGatewayTask(null)}
            />
          </Suspense>
        );
      }

      if (gatewayState.kind !== "onboarding_incomplete" && !hasAcceptedCurrentTerms(profile)) {
        return (
          <Suspense fallback={<FullScreenLoader message="Loading terms..." />}>
            <TermsAcceptanceGate
              checked={termsAcceptedChecked}
              pending={actionPending}
              onCheckedChange={setTermsAcceptedChecked}
              onAccept={handleAcceptTerms}
              onOpenTerms={() => navigateTo("/terms")}
            />
          </Suspense>
        );
      }

      return (
        <Suspense fallback={<FullScreenLoader message="Loading start..." />}>
          <RoleGatewayScreen
            gatewayState={gatewayState}
            profileName={profileDisplayName(profile)}
            onOpenDashboard={() => {
              if (!openRoleApp(gatewayState.role, "/")) navigateTo(gatewayState.dashboardPath);
            }}
            onResumeOnboarding={() => {
              if (!openRoleApp(gatewayState.role, "/")) setStartGatewayTask("onboarding");
            }}
            onOpenSettings={() => {
              if (!openRoleApp(gatewayState.role, "/settings")) navigateTo("/settings");
            }}
            onOpenSupport={() => {
              if (!openRoleApp(gatewayState.role, "/support")) navigateTo("/support");
            }}
            onSignOut={handleSignOut}
          />
        </Suspense>
      );
    }

    return (
      <main className="auth-shell">
        <section className="auth-card">
          <h1>Direct access restricted</h1>
          <p className="muted">Your dashboard must be accessed through your app subdomain.</p>
          <button type="button" onClick={() => navigateTo("/start")}>
            Go to Start
          </button>
        </section>
      </main>
    );
  }

  // 2. Role App Build Rendering
  if (!session) {
    return (
      <Suspense fallback={<FullScreenLoader message="Loading sign-in..." />}>
        <AuthScreen
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
          onRequestPasswordReset={handleRequestPasswordReset}
          onResendVerification={handleResendVerification}
          onOpenTerms={() => navigateTo("/terms")}
          pending={authPending}
          verificationPending={verificationPending}
          error={authError}
          message={authMessage}
          verificationEmail={pendingVerificationEmail}
          preferredRole={currentAppRole}
          lockedRole={currentAppRole}
          showRoleGateway={false}
          allowSignup={currentAppRole !== "admin"}
          authContextLabel={`For ${getAppRoleLabel(currentAppRole).toLowerCase()} accounts`}
        />
      </Suspense>
    );
  }

  if (loadingApp || !profile) {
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
          <ShellContentLoader message="Loading your workspace..." />
        </div>
      </main>
    );
  }

  if (gatewayState.kind === "onboarding_incomplete") {
    return (
      <Suspense fallback={<FullScreenLoader message="Loading onboarding..." />}>
        <OnboardingScreen
          profile={profile}
          pending={onboardingPending}
          error={authError}
          onComplete={handleCompleteOnboarding}
          mode="resume"
        />
      </Suspense>
    );
  }

  if (!hasAcceptedCurrentTerms(profile)) {
    return (
      <Suspense fallback={<FullScreenLoader message="Loading terms..." />}>
        <TermsAcceptanceGate
          checked={termsAcceptedChecked}
          pending={actionPending}
          onCheckedChange={setTermsAcceptedChecked}
          onAccept={handleAcceptTerms}
          onOpenTerms={() => navigateTo("/terms")}
        />
      </Suspense>
    );
  }

  const riderActiveJobs = orders.filter((order) => ACTIVE_RIDER_STATUSES.has(order.status));
  const studentOrderTotalMc = getStudentOrderTotal(studentMenuItems, studentCart, DEFAULT_DELIVERY_FEE_MC);
  const studentHasInsufficientBalance = profile?.role === "student"
    && studentOrderTotalMc > 0
    && Number(wallet?.available_balance_mc ?? 0) < studentOrderTotalMc;
  const unreadNotificationCount = notifications.filter((notification) => !notification.is_read).length;
  const dashboardPath = roleDashboardPath(profile?.role);
  const emailVerified = isEmailVerifiedUser(session?.user);
  const pushConfigured = isPushMessagingConfigured();
  const pushSupported = isPushNotificationSupported();
  const verificationEmail = String(session?.user?.email ?? pendingVerificationEmail ?? "").trim().toLowerCase();
  const shellPageClass = pathname === "/profile"
    ? "page-profile"
    : pathname === "/settings"
      ? "page-settings"
      : pathname === "/support"
        ? "page-support"
        : "page-dashboard";
  const RoleIcon = roleIcon(profile?.role);

  return (
    <main className={`app-shell role-${profile?.role ?? "guest"} ${shellPageClass}`}>
      <header className="app-header">
        <div className="brand-lockup">
          <div className="brand-copy">
            <span className="brand-name-text">ChopBox</span>
            <div className="brand-role-row">
              <span className="brand-role-icon" aria-hidden="true">
                <RoleIcon size={16} strokeWidth={2} />
              </span>
              <h1>{roleTitle(profile?.role)}</h1>
            </div>
          </div>
        </div>

        <div className="header-actions">
          {profile?.role === "student" && wallet ? (
            <div className="header-balance">
              <WalletMinimal size={16} strokeWidth={1.9} />
              <span>GHS {Number(wallet.available_balance_mc ?? 0).toFixed(2)}</span>
            </div>
          ) : null}
          {profile?.role !== "admin" ? (
            <button
              type="button"
              className="notification-trigger secondary icon-button"
              title="Notifications"
              onClick={() => {
                setNotificationsOpen((current) => !current);
                setProfileMenuOpen(false);
              }}
            >
              <Bell size={18} strokeWidth={1.9} />
              {unreadNotificationCount > 0 ? (
                <span className="notification-count">{unreadNotificationCount}</span>
              ) : null}
            </button>
          ) : null}
          <button
            type="button"
            className="secondary icon-button"
            title="Refresh"
            onClick={() => {
              setProfileMenuOpen(false);
              refreshRoleData();
            }}
            disabled={loadingApp || actionPending}
          >
            <RefreshCw size={18} strokeWidth={1.9} />
          </button>
          <div
            className={profileMenuOpen ? "profile-menu-wrap open" : "profile-menu-wrap"}
            ref={profileMenuRef}
          >
            <button
              type="button"
              className="secondary profile-trigger"
              title="Account"
              onClick={() => {
                setProfileMenuOpen((current) => !current);
                setNotificationsOpen(false);
              }}
            >
              <ProfileAvatar
                src={profile?.avatar_url}
                name={profileDisplayName(profile)}
                size="sm"
              />
              <ChevronDown size={16} strokeWidth={1.9} />
            </button>
            {profileMenuOpen ? (
              <div className="profile-menu">
                <button
                  type="button"
                  className="profile-menu-item"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigateTo("/settings");
                  }}
                >
                  <Settings size={16} strokeWidth={1.9} />
                  <span className="profile-menu-label">Settings</span>
                </button>
                <button
                  type="button"
                  className="profile-menu-item"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigateTo("/support");
                  }}
                >
                  <LifeBuoy size={16} strokeWidth={1.9} />
                  <span className="profile-menu-label">Help</span>
                </button>
                <button
                  type="button"
                  className="profile-menu-item"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigateTo("/terms");
                  }}
                >
                  <ReceiptText size={16} strokeWidth={1.9} />
                  <span className="profile-menu-label">Terms</span>
                </button>
                <button
                  type="button"
                  className="profile-menu-item danger"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    handleSignOut();
                  }}
                >
                  <LogOut size={16} strokeWidth={1.9} />
                  <span className="profile-menu-label">Sign out</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <StatusBanner status={status} />

      {profile?.role !== "admin" && !emailVerified ? (
        <section className="email-verification-banner surface-strip">
          <div className="email-verification-copy">
            <span className="section-icon-badge">
              <MailCheck size={16} strokeWidth={1.9} />
            </span>
            <div>
              <strong>Please verify your email to continue</strong>
              <p className="muted">{verificationRestrictionMessage(profile?.role)}</p>
            </div>
          </div>
          <button
            type="button"
            className="secondary compact-button"
            onClick={() => handleResendVerification(verificationEmail)}
            disabled={verificationPending || !verificationEmail}
          >
            {verificationPending ? "Sending..." : "Resend verification"}
          </button>
        </section>
      ) : null}

      {profile?.role !== "admin" && notificationsOpen ? (
        <div className="notification-overlay" onClick={() => setNotificationsOpen(false)}>
          <div className="notification-sheet" onClick={(event) => event.stopPropagation()}>
            <NotificationsPanel
              notifications={notifications}
              unreadCount={unreadNotificationCount}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onBack={() => setNotificationsOpen(false)}
              actionPending={actionPending}
            />
          </div>
        </div>
      ) : null}

      {loadingApp ? <ShellContentLoader message="Refreshing data..." /> : null}

      {pathname === "/settings" ? (
        <Suspense fallback={<ShellContentLoader message="Loading settings..." />}>
          <SettingsPage
            profile={profile}
            email={session?.user?.email ?? ""}
            emailVerified={emailVerified}
            roleLabel={roleTitle(profile?.role)}
            pending={profilePending}
            verificationPending={verificationPending}
            pushConfigured={pushConfigured}
            pushSupported={pushSupported}
            pushPermissionState={pushPermissionState}
            pushEnabled={pushEnabled}
            pushPending={pushPending}
            onBack={() => navigateTo(dashboardPath)}
            onOpenProfile={() => navigateTo("/profile")}
            onOpenSupport={() => navigateTo("/support")}
            onOpenTerms={() => navigateTo("/terms")}
            onResendVerification={handleResendVerification}
            onSaveNotificationPreferences={handleSaveNotificationPreferences}
            onEnablePushNotifications={handleEnablePushNotifications}
            onDisablePushNotifications={handleDisablePushNotifications}
            onChangePassword={handleChangePassword}
            onSignOut={() => {
              setProfileMenuOpen(false);
              handleSignOut();
            }}
          />
        </Suspense>
      ) : null}

      {pathname === "/support" ? (
        <Suspense fallback={<ShellContentLoader message="Loading help..." />}>
          <SupportPage
            onBack={() => navigateTo("/settings")}
            onOpenTerms={() => navigateTo("/terms")}
          />
        </Suspense>
      ) : null}

      {pathname === "/profile" ? (
        <Suspense fallback={<ShellContentLoader message="Loading profile..." />}>
          <ProfilePage
            profile={profile}
            email={session?.user?.email ?? ""}
            roleLabel={roleTitle(profile?.role)}
            pending={profilePending}
            onBack={() => navigateTo("/settings")}
            onSaveUsername={handleSaveProfileUsername}
            onUploadAvatar={handleUploadProfileAvatar}
            onRemoveAvatar={handleRemoveProfileAvatar}
          />
        </Suspense>
      ) : null}

      {pathname !== "/profile" && pathname !== "/settings" && pathname !== "/support" && profile?.role === "student" ? (
        <Suspense fallback={<ShellContentLoader message="Loading student dashboard..." />}>
          <StudentDashboard
            profileName={profile?.full_name ?? ""}
            wallet={wallet}
            orders={orders}
            issues={orderIssues}
            topupRequests={manualTopupRequests}
            topupAmountGhs={manualTopupForm.amount_ghs}
            vendors={vendors}
            dropoffLocations={dropoffLocations}
            menuItems={studentMenuItems}
            cart={studentCart}
            vendorProfileId={studentForm.vendor_profile_id}
            deliveryFeeMc={DEFAULT_DELIVERY_FEE_MC}
            availableBalanceMc={Number(wallet?.available_balance_mc ?? 0)}
            firstEntryActive={studentFirstEntryActive}
            emailVerified={emailVerified}
            insufficientBalance={studentHasInsufficientBalance}
            scheduledLeadTimeMinutes={SCHEDULE_ORDER_LEAD_TIME_MINUTES}
            scheduleMode={studentForm.timing}
            scheduledFor={studentForm.scheduled_for}
            selectedDropoffLocationId={studentForm.dropoff_location_id}
            dropoffRoomNote={studentForm.dropoff_room_note}
            onScheduleModeChange={(mode) => {
              setStudentForm((current) => ({
                ...current,
                timing: mode,
                scheduled_for: mode === "now" ? "" : current.scheduled_for,
              }));
            }}
            onScheduledForChange={(value) => {
              setStudentForm((current) => ({
                ...current,
                scheduled_for: value,
              }));
            }}
            onDropoffLocationChange={(value) => {
              setStudentForm((current) => ({
                ...current,
                dropoff_location_id: value,
              }));
            }}
            onDropoffRoomNoteChange={(value) => {
              setStudentForm((current) => ({
                ...current,
                dropoff_room_note: value,
              }));
            }}
            onVendorChange={handleStudentVendorChange}
            onQuantityChange={(itemId, quantity) => {
              setStudentCart((current) => ({
                ...current,
                [itemId]: quantity,
              }));
            }}
            onPlaceOrder={handlePlaceOrder}
            onReorder={handleReorder}
            onCancelScheduledOrder={handleCancelScheduledOrder}
            onReportIssue={handleReportOrderIssue}
            onTopupAmountChange={(value) => {
              setManualTopupForm({ amount_ghs: value });
            }}
            onRequestTopup={handleRequestManualTopup}
            actionPending={actionPending}
            orderConfirmation={studentOrderConfirmation}
            onDismissOrderConfirmation={() => setStudentOrderConfirmation(null)}
            unreadNotificationCount={unreadNotificationCount}
            notificationsOpen={notificationsOpen}
            onToggleNotifications={() => {
              setNotificationsOpen((current) => !current);
              setProfileMenuOpen(false);
            }}
            onRefresh={() => {
              setProfileMenuOpen(false);
              refreshRoleData();
            }}
            refreshPending={loadingApp || actionPending}
            profileUsername={profile?.username ?? ""}
            profileAvatarUrl={profile?.avatar_url ?? ""}
            onOpenProfile={() => navigateTo("/settings")}
            onOpenSupport={() => navigateTo("/support")}
            onOpenTerms={() => navigateTo("/terms")}
            onSignOut={() => {
              setProfileMenuOpen(false);
              handleSignOut();
            }}
          />
        </Suspense>
      ) : null}

      {pathname !== "/profile" && pathname !== "/settings" && pathname !== "/support" && profile?.role === "vendor" ? (
        <Suspense fallback={<ShellContentLoader message="Loading vendor dashboard..." />}>
          <VendorDashboard
            approvalStatus={profile.vendor_status}
            approvalNote={profile.vendor_review_note}
            emailVerified={emailVerified}
            isApproved={Boolean(profile.vendor_is_approved)}
            isOpen={Boolean(profile.vendor_is_open)}
            maxActiveOrders={profile.vendor_max_active_orders ?? 6}
            orders={orders}
            issues={orderIssues}
            earnings={vendorEarnings}
            payoutRequests={payoutRequests}
            onTransition={handleTransition}
            onRequestPayout={handleRequestVendorPayout}
            onToggleOpen={handleToggleVendorOpen}
            actionPending={actionPending}
            status={status}
            menuItems={vendorMenuItems}
            menuForm={vendorMenuForm}
            onMenuFormChange={(field, value) => {
              setVendorMenuForm((current) => ({ ...current, [field]: value }));
            }}
            onCreateMenuItem={handleCreateMenuItem}
            onUpdateMenuItem={handleUpdateMenuItem}
            onToggleMenuItem={handleToggleMenuItem}
            profileName={profileDisplayName(profile)}
            profileUsername={profile?.username ?? ""}
            profileAvatarUrl={profile?.avatar_url ?? ""}
            unreadNotificationCount={unreadNotificationCount}
            notificationsOpen={notificationsOpen}
            refreshPending={loadingApp || actionPending}
            onToggleNotifications={() => {
              setNotificationsOpen((current) => !current);
              setProfileMenuOpen(false);
            }}
            onRefresh={() => {
              setProfileMenuOpen(false);
              refreshRoleData();
            }}
            onOpenProfile={() => navigateTo("/settings")}
            onOpenSupport={() => navigateTo("/support")}
            onOpenTerms={() => navigateTo("/terms")}
            onSignOut={() => {
              setProfileMenuOpen(false);
              handleSignOut();
            }}
          />
        </Suspense>
      ) : null}

      {pathname !== "/profile" && pathname !== "/settings" && pathname !== "/support" && profile?.role === "rider" ? (
        <Suspense fallback={<ShellContentLoader message="Loading rider dashboard..." />}>
          <RiderDashboard
            verificationStatus={profile.rider_status}
            verificationNote={profile.rider_review_note}
            emailVerified={emailVerified}
            isVerified={Boolean(profile.rider_is_verified)}
            isOnline={Boolean(profile.rider_is_online)}
            maxActiveOrders={profile.rider_max_active_orders ?? 2}
            orders={orders}
            availableJobs={availableJobs}
            issues={orderIssues}
            activeJobs={riderActiveJobs}
            earnings={riderEarnings}
            payoutRequests={payoutRequests}
            payoutMinimumMc={RIDER_PAYOUT_MINIMUM_MC}
            pins={pins}
            onPinChange={(orderId, pin) => {
              setPins((current) => ({
                ...current,
                entered: {
                  ...current.entered,
                  [orderId]: pin,
                },
              }));
            }}
            onClaimJob={handleClaimJob}
            onToggleOnline={handleToggleRiderOnline}
            onRequestPayout={handleRequestRiderPayout}
            onConfirmPickup={handleConfirmPickup}
            onTransition={handleTransition}
            onConfirmDelivery={handleConfirmDelivery}
            actionPending={actionPending}
            profileName={profileDisplayName(profile)}
            profileUsername={profile?.username ?? ""}
            profileAvatarUrl={profile?.avatar_url ?? ""}
            unreadNotificationCount={unreadNotificationCount}
            notificationsOpen={notificationsOpen}
            refreshPending={loadingApp || actionPending}
            onToggleNotifications={() => {
              setNotificationsOpen((current) => !current);
              setProfileMenuOpen(false);
            }}
            onRefresh={() => {
              setProfileMenuOpen(false);
              refreshRoleData();
            }}
            onOpenProfile={() => navigateTo("/settings")}
            onOpenSupport={() => navigateTo("/support")}
            onOpenTerms={() => navigateTo("/terms")}
            onSignOut={() => {
              setProfileMenuOpen(false);
              handleSignOut();
            }}
          />
        </Suspense>
      ) : null}

      {pathname !== "/profile" && pathname !== "/settings" && pathname !== "/support" && profile?.role === "admin" ? (
        <Suspense fallback={<ShellContentLoader message="Loading admin dashboard..." />}>
          <AdminDashboard
            snapshot={adminOps ?? {
              latestOrders: [],
              operationalOrders: [],
              orderEvents: [],
              walletLedger: [],
              walletAccounts: [],
              manualTopupRequests: [],
              vendorEarnings: [],
              riderEarnings: [],
              payoutRequests: [],
              adminAuditLogs: [],
              orderIssues: [],
              metrics: {
                topStrip: {
                  orders_today: 0,
                  active_orders: 0,
                  completed_today: 0,
                  transaction_value_today: 0,
                  ready_for_pickup: 0,
                  delayed_orders: 0,
                  flagged_orders: 0,
                  active_riders: 0,
                  riders_at_capacity: 0,
                  vendors_at_capacity: 0,
                },
                zones: [],
                issues: {
                  open_count: 0,
                  by_type: [],
                  top_vendors: [],
                  top_riders: [],
                },
                performance: {
                  avg_order_to_pickup_minutes: null,
                  avg_pickup_to_delivery_minutes: null,
                },
                finance: {
                  total_platform_fees_today: 0,
                  average_order_value_today: 0,
                  orders_per_user_today: 0,
                  rider_cost_today: 0,
                  cost_per_delivery_today: 0,
                  net_margin_today: 0,
                  net_margin_per_order_today: 0,
                },
                wallet: {
                  total_available_balance: 0,
                  total_reserved_balance: 0,
                  total_wallet_balance: 0,
                  inflow_7d: 0,
                  outflow_7d: 0,
                  trend_7d: [],
                },
              },
              operationalSettings: {
                max_orders_per_vendor: 6,
                max_batch_size: 2,
                rider_job_limit: 2,
              },
              vendorApprovals: [],
              riderVerifications: [],
            }}
            profileName={profileDisplayName(profile)}
            profileUsername={profile?.username ?? ""}
            profileAvatarUrl={profile?.avatar_url ?? ""}
            unreadNotificationCount={unreadNotificationCount}
            notificationsOpen={notificationsOpen}
            refreshPending={loadingApp || actionPending}
            onToggleNotifications={() => {
              setNotificationsOpen((current) => !current);
              setProfileMenuOpen(false);
            }}
            onRefresh={() => {
              setProfileMenuOpen(false);
              refreshRoleData();
            }}
            onOpenProfile={() => navigateTo("/settings")}
            onOpenSupport={() => navigateTo("/support")}
            onOpenTerms={() => navigateTo("/terms")}
            onSignOut={() => {
              setProfileMenuOpen(false);
              handleSignOut();
            }}
            onMarkEarningsAvailable={handleMarkEarningsAvailable}
            onApproveTopup={handleApproveManualTopup}
            onRejectTopup={handleRejectManualTopup}
            onFlagOrderAttention={handleAdminFlagOrder}
            onReleaseRiderClaim={handleAdminReleaseRiderClaim}
            onAssignRider={handleAdminAssignRider}
            onCancelOrder={handleAdminCancelStuckOrder}
            onOverrideOrderStatus={handleAdminOverrideOrderStatus}
            onReviewVendorApplication={handleAdminReviewVendorApplication}
            onSetVendorApproval={handleAdminSetVendorApproval}
            onSetVendorCapacity={handleAdminSetVendorCapacity}
            onSetRiderVerification={handleAdminSetRiderVerification}
            onSetRiderCapacity={handleAdminSetRiderCapacity}
            onUpdateOperationalSettings={handleAdminUpdateOperationalSettings}
            onUpdateOrderIssue={handleAdminUpdateOrderIssue}
            onApprovePayout={handleAdminApprovePayout}
            onRejectPayout={handleAdminRejectPayout}
            onMarkPayoutPaid={handleAdminMarkPayoutPaid}
            actionPending={actionPending}
          />
        </Suspense>
      ) : null}
    </main>
  );
}

