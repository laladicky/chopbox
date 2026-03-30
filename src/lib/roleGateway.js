import { currentAppRole, isRoleAppBuild, roleDashboardPath, roleFromDashboardPath, getRoleAppUrl, getPublicSiteUrl } from "./appConfig.js";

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
  const isRoleBuild = isRoleAppBuild(appRole);

  if (isRoleBuild) {
    if (!session?.user) {
      if (pathname === "/auth/callback" || pathname === "/reset-password") {
        return null;
      }
      // Unauthenticated access goes to main auth with role context.
      const publicStartUrl = getPublicSiteUrl();
      if (publicStartUrl) {
        const base = publicStartUrl.endsWith("/") ? `${publicStartUrl}start` : `${publicStartUrl}/start`;
        return `${base}?role=${encodeURIComponent(appRole)}`;
      }
      return `/start?role=${encodeURIComponent(appRole)}`; // Fallback to path if strictly no domain configured
    }

    if (!profile?.role) {
      return null; // Wait for profile to load
    }

    if (profile.role !== appRole) {
      if (pathname === "/auth/callback" || pathname === "/reset-password") {
        return null;
      }
      // Wrong-role access: redirect to correct role app
      return getRoleAppUrl(profile.role, "/");
    }

    // Authenticated, correct role. Ensure no public/wrong paths.
    // Allowed paths: /, dashboardPath, and special paths
    const allowedDashboardPath = roleDashboardPath(appRole);

    // Prevent marketing paths in role app build
    if (["/why-chopbox", "/how-it-works", "/vendors/apply", "/vendors/status", "/start"].includes(pathname)) {
      return "/";
    }

    if (SPECIAL_PATHS.has(pathname)) {
      return null;
    }

    if (pathname !== "/" && pathname !== allowedDashboardPath) {
      return "/"; // Enforce locked route
    }

    return null;
  }

  // Web App Build
  if (!session?.user) {
    if (pathname === "/auth/callback" || pathname === "/reset-password" || pathname === "/start") {
      return null;
    }

    if (["/", "/why-chopbox", "/how-it-works", "/vendors/apply", "/vendors/status", "/terms"].includes(pathname)) {
      return null;
    }

    // Explicitly handle legacy redirect shims to preserve context
    if (["/student", "/vendor", "/rider", "/admin"].includes(pathname)) {
      const role = pathname.replace("/", "");
      return `/start?role=${role}`;
    }

    // Redirect any other path to start gateway
    return "/start";
  }

  if (!profile?.role) {
    return null; // Wait for profile connection
  }

  if (pathname === "/auth/callback" || pathname === "/reset-password") {
    return null; // Let the component handle the session rendering
  }

  // Authenticated user on Web App goes to their correct role app
  const targetUrl = getRoleAppUrl(profile.role, "/");
  return targetUrl || null; // Return null instead of roleDashboardPath to prevent legacy shim redirect loops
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
