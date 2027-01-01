const APP_ROLE_DEFINITIONS = {
  web: {
    key: "web",
    label: "Web",
    title: "ChopBox",
    shortName: "ChopBox",
    manifestPath: "/manifest.json",
    dashboardPath: "/start",
    icon192: "/chopbox-icon.svg",
    icon512: "/chopbox-icon.svg",
  },
  student: {
    key: "student",
    label: "Student",
    title: "ChopBox Student",
    shortName: "CB Student",
    manifestPath: "/manifests/student.webmanifest",
    dashboardPath: "/student",
    icon192: "/icons/student-192.png",
    icon512: "/icons/student-512.png",
  },
  vendor: {
    key: "vendor",
    label: "Vendor",
    title: "ChopBox Vendor",
    shortName: "CB Vendor",
    manifestPath: "/manifests/vendor.webmanifest",
    dashboardPath: "/vendor",
    icon192: "/icons/vendor-192.png",
    icon512: "/icons/vendor-512.png",
  },
  rider: {
    key: "rider",
    label: "Rider",
    title: "ChopBox Rider",
    shortName: "CB Rider",
    manifestPath: "/manifests/rider.webmanifest",
    dashboardPath: "/rider",
    icon192: "/icons/rider-192.png",
    icon512: "/icons/rider-512.png",
  },
  admin: {
    key: "admin",
    label: "Admin",
    title: "ChopBox Admin",
    shortName: "CB Admin",
    manifestPath: "/manifests/admin.webmanifest",
    dashboardPath: "/admin",
    icon192: "/icons/admin-192.png",
    icon512: "/icons/admin-512.png",
  },
};

const ROLE_APP_KEYS = ["student", "vendor", "rider", "admin"];
const APP_ROLE_KEYS = ["web", ...ROLE_APP_KEYS];
const ROLE_URL_ENV_MAP = {
  web: ["VITE_WEB_URL", "VITE_SITE_URL", "VITE_APP_URL"],
  student: ["VITE_STUDENT_URL"],
  vendor: ["VITE_VENDOR_URL"],
  rider: ["VITE_RIDER_URL"],
  admin: ["VITE_ADMIN_URL"],
};

function normalizeUrl(value) {
  const normalized = String(value ?? "").trim();
  return normalized ? normalized.replace(/\/$/, "") : "";
}

function readEnvUrl(keys) {
  for (const key of keys) {
    const candidate = normalizeUrl(import.meta.env[key]);
    if (candidate) {
      return candidate;
    }
  }

  return "";
}

export function normalizeAppRole(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return APP_ROLE_KEYS.includes(normalized) ? normalized : "web";
}

function detectRoleFromHostname() {
  if (typeof window === "undefined") {
    return "web";
  }

  const host = String(window.location.hostname ?? "").toLowerCase();
  if (host.startsWith("student.")) return "student";
  if (host.startsWith("vendor.")) return "vendor";
  if (host.startsWith("rider.")) return "rider";
  if (host.startsWith("admin.")) return "admin";
  return "web";
}

const envRole = normalizeAppRole(import.meta.env.VITE_APP_ROLE);
export const currentAppRole = envRole !== "web" || String(import.meta.env.VITE_APP_ROLE ?? "").trim()
  ? envRole
  : detectRoleFromHostname();

export function getAppRoleDefinition(role = currentAppRole) {
  return APP_ROLE_DEFINITIONS[normalizeAppRole(role)] ?? APP_ROLE_DEFINITIONS.web;
}

export function getAppRoleLabel(role = currentAppRole) {
  return getAppRoleDefinition(role).label;
}

export function roleDashboardPath(role) {
  return getAppRoleDefinition(role).dashboardPath ?? "/";
}

export function isRoleDashboardPath(pathname) {
  return ROLE_APP_KEYS.some((role) => roleDashboardPath(role) === pathname);
}

export function roleFromDashboardPath(pathname) {
  return ROLE_APP_KEYS.find((role) => roleDashboardPath(role) === pathname) ?? null;
}

export function isWebAppBuild(role = currentAppRole) {
  return normalizeAppRole(role) === "web";
}

export function isRoleAppBuild(role = currentAppRole) {
  return ROLE_APP_KEYS.includes(normalizeAppRole(role));
}

export function currentAppTitle() {
  return getAppRoleDefinition().title;
}

export function currentAppShortName() {
  return getAppRoleDefinition().shortName;
}

export function currentAppManifestPath() {
  return getAppRoleDefinition().manifestPath;
}

export function currentAppIcon192() {
  return getAppRoleDefinition().icon192;
}

export function currentAppIcon512() {
  return getAppRoleDefinition().icon512;
}

export function getCurrentAppOrigin() {
  const configured = normalizeUrl(import.meta.env.VITE_APP_URL);

  if (configured) {
    return configured;
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return readEnvUrl(ROLE_URL_ENV_MAP[currentAppRole] ?? ["VITE_APP_URL"]);
}

export function getConfiguredAppOrigin(role = currentAppRole) {
  const normalizedRole = normalizeAppRole(role);
  const configured = readEnvUrl(ROLE_URL_ENV_MAP[normalizedRole] ?? []);

  if (configured) {
    return configured;
  }

  if (normalizedRole === currentAppRole) {
    return getCurrentAppOrigin();
  }

  return "";
}

export function getPublicSiteUrl() {
  const webOrigin = getConfiguredAppOrigin("web");
  if (webOrigin) {
    return webOrigin;
  }
  return currentAppRole === "web" ? getCurrentAppOrigin() : "";
}

export function getRoleAppUrl(role, pathname = "/") {
  const origin = getConfiguredAppOrigin(role);

  if (!origin) {
    return "";
  }

  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;

  try {
    return new URL(normalizedPath, `${origin}/`).toString();
  } catch {
    return `${origin}${normalizedPath}`;
  }
}

export function getCurrentAppUrl(pathname = "/") {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const origin = getCurrentAppOrigin();

  try {
    return new URL(normalizedPath, `${origin}/`).toString();
  } catch {
    return `${origin}${normalizedPath}`;
  }
}

export function resolveAuthTargetRole(preferredRole = null) {
  if (isRoleAppBuild()) {
    return currentAppRole;
  }

  return ROLE_APP_KEYS.includes(preferredRole) ? preferredRole : "student";
}

export function getAuthCallbackUrl(targetRole = null) {
  const resolvedRole = resolveAuthTargetRole(targetRole);
  const preferredUrl = getRoleAppUrl(resolvedRole, "/auth/callback");
  return preferredUrl || getCurrentAppUrl("/auth/callback");
}

export function getResetPasswordUrl(targetRole = null) {
  const resolvedRole = resolveAuthTargetRole(targetRole);
  const preferredUrl = getRoleAppUrl(resolvedRole, "/reset-password");
  return preferredUrl || getCurrentAppUrl("/reset-password");
}

export function canOpenRoleApp(role) {
  return Boolean(getConfiguredAppOrigin(role));
}
