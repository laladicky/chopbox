import { currentAppRole, isRoleAppBuild, roleDashboardPath, roleFromDashboardPath } from "./appConfig.js";

const SPECIAL_PATHS = new Set([
  "/",
  "/why-chopbox",
  "/how-it-works",
  "/start",
  "/auth/callback",
  "/reset-password",
  "/terms",
  "/profile",
  "/settings",
  "/support",
  "/vendors/apply",
  "/vendors/status",
]);

const ENTRY_ROLES = new Set(["student", "vendor", "rider"]);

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
  appRole = currentAppRole,
}) {
  if (isRoleAppBuild(appRole) && pathname === "/start") {
    return "/";
  }

  if (SPECIAL_PATHS.has(pathname)) {
    return null;
  }

  const requestedRole = roleFromDashboardPath(pathname);

  if (isRoleAppBuild(appRole)) {
    const allowedDashboardPath = roleDashboardPath(appRole);
    const isAllowedRolePath = pathname === "/" || pathname === allowedDashboardPath;

    if (!isAllowedRolePath) {
      return "/";
    }

    if (!session?.user || !profile?.role) {
      return null;
    }

    if (profile.role !== appRole) {
      return null;
    }

    if (requestedRole && requestedRole !== profile.role) {
      return "/";
    }

    return null;
  }

  if (!session?.user) {
    if (pathname === "/admin") {
      return "/start";
    }

    if ((pathname === "/student" || pathname === "/vendor" || pathname === "/rider") && !isStandalone) {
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
  if (isRoleAppBuild()) {
    return currentAppRole;
  }

  if (ENTRY_ROLES.has(preferredRole)) {
    return preferredRole;
  }

  const pathRole = roleFromDashboardPath(pathname);

  if (pathRole === "student") {
    return "student";
  }

  if ((pathRole === "vendor" || pathRole === "rider") && isStandalone) {
    return pathRole;
  }

  return "student";
}
