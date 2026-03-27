import { roleDashboardPath } from "./pwa.js";

const SPECIAL_PATHS = new Set([
  "/",
  "/start",
  "/auth/callback",
  "/reset-password",
  "/terms",
  "/profile",
  "/settings",
  "/support",
]);

const ROLE_ROUTE_PATHS = {
  student: "/student",
  vendor: "/vendor",
  rider: "/rider",
  admin: "/admin",
};

const ENTRY_ROLES = new Set(["student", "vendor", "rider"]);

function roleFromPath(pathname) {
  return Object.entries(ROLE_ROUTE_PATHS).find(([, value]) => value === pathname)?.[0] ?? null;
}

function vendorGatewayState(profile, dashboardPath) {
  if (profile?.vendor_status === "rejected" || profile?.vendor_rejected_at) {
    return {
      kind: "needs_action",
      role: "vendor",
      dashboardPath,
      reviewNote: profile?.vendor_review_note ?? null,
    };
  }

  if (!profile?.vendor_is_approved) {
    return {
      kind: "pending_approval",
      role: "vendor",
      dashboardPath,
      reviewNote: profile?.vendor_review_note ?? null,
    };
  }

  return {
    kind: "active",
    role: "vendor",
    dashboardPath,
    reviewNote: null,
  };
}

function riderGatewayState(profile, dashboardPath) {
  if (profile?.rider_status === "rejected" || profile?.rider_rejected_at) {
    return {
      kind: "needs_action",
      role: "rider",
      dashboardPath,
      reviewNote: profile?.rider_review_note ?? null,
    };
  }

  if (!profile?.rider_is_verified) {
    return {
      kind: "pending_approval",
      role: "rider",
      dashboardPath,
      reviewNote: profile?.rider_review_note ?? null,
    };
  }

  return {
    kind: "active",
    role: "rider",
    dashboardPath,
    reviewNote: null,
  };
}

export function resolveGatewayRoleState({ session, profile }) {
  if (!session?.user) {
    return {
      kind: "unauthenticated",
      role: null,
      dashboardPath: "/start",
      reviewNote: null,
    };
  }

  if (!profile?.role) {
    return {
      kind: "loading",
      role: null,
      dashboardPath: "/start",
      reviewNote: null,
    };
  }

  const dashboardPath = roleDashboardPath(profile.role);

  if (!profile.onboarding_completed_at) {
    return {
      kind: "onboarding_incomplete",
      role: profile.role,
      dashboardPath,
      reviewNote: null,
    };
  }

  if (profile.role === "vendor") {
    return vendorGatewayState(profile, dashboardPath);
  }

  if (profile.role === "rider") {
    return riderGatewayState(profile, dashboardPath);
  }

  return {
    kind: "active",
    role: profile.role,
    dashboardPath,
    reviewNote: null,
  };
}

export function resolveRoleRouteRedirect({
  pathname,
  session,
  profile,
  isStandalone,
}) {
  if (SPECIAL_PATHS.has(pathname)) {
    return null;
  }

  const requestedRole = roleFromPath(pathname);

  if (!session?.user) {
    if (pathname === "/student") {
      return "/start";
    }

    if ((pathname === "/vendor" || pathname === "/rider") && !isStandalone) {
      return null;
    }

    return null;
  }

  if (!profile?.role) {
    return null;
  }

  const dashboardPath = roleDashboardPath(profile.role);

  if (requestedRole) {
    return pathname === dashboardPath ? null : dashboardPath;
  }

  return dashboardPath;
}

export function resolvePreferredStartRole({
  pathname,
  preferredRole,
  isStandalone,
}) {
  if (ENTRY_ROLES.has(preferredRole)) {
    return preferredRole;
  }

  const pathRole = roleFromPath(pathname);

  if (pathRole === "student") {
    return "student";
  }

  if ((pathRole === "vendor" || pathRole === "rider") && isStandalone) {
    return pathRole;
  }

  return "student";
}
