const ROLE_DASHBOARD_PATHS = {
  student: "/student",
  vendor: "/vendor",
  rider: "/rider",
  admin: "/admin",
};

const ROLE_MANIFESTS = {
  student: "/manifest-student.json",
  vendor: "/manifest-vendor.json",
  rider: "/manifest-rider.json",
  admin: "/manifest-admin.json",
};

const SPECIAL_APP_PATHS = new Set([
  "/profile",
  "/settings",
  "/support",
  "/terms",
  "/reset-password",
  "/auth/callback",
]);

let serviceWorkerRegistrationPromise = null;

function normalizeConfigValue(value) {
  const normalized = String(value ?? "").trim();
  return normalized || "";
}

function readFirebaseMessagingConfig() {
  const apiKey = normalizeConfigValue(import.meta.env.VITE_FIREBASE_API_KEY);
  const projectId = normalizeConfigValue(import.meta.env.VITE_FIREBASE_PROJECT_ID);
  const messagingSenderId = normalizeConfigValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const appId = normalizeConfigValue(import.meta.env.VITE_FIREBASE_APP_ID);
  const vapidKey = normalizeConfigValue(import.meta.env.VITE_FIREBASE_VAPID_KEY);

  if (!apiKey || !projectId || !messagingSenderId || !appId || !vapidKey) {
    return null;
  }

  return {
    apiKey,
    authDomain: normalizeConfigValue(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: normalizeConfigValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || `${projectId}.appspot.com`,
    messagingSenderId,
    appId,
    vapidKey,
  };
}

function serviceWorkerUrl() {
  const config = readFirebaseMessagingConfig();

  if (!config) {
    return "/sw.js";
  }

  const params = new URLSearchParams({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
    vapidKey: config.vapidKey,
  });

  return `/sw.js?${params.toString()}`;
}

export function roleDashboardPath(role) {
  return ROLE_DASHBOARD_PATHS[role] ?? "/";
}

export function isRoleDashboardPath(pathname) {
  return Object.values(ROLE_DASHBOARD_PATHS).includes(pathname);
}

export function isSpecialAppPath(pathname) {
  return SPECIAL_APP_PATHS.has(pathname);
}

export function roleFromDashboardPath(pathname) {
  return Object.entries(ROLE_DASHBOARD_PATHS).find(([, value]) => value === pathname)?.[0] ?? null;
}

export function manifestHrefForContext(pathname, role) {
  const resolvedRole = role && ROLE_MANIFESTS[role]
    ? role
    : roleFromDashboardPath(pathname);

  return resolvedRole ? ROLE_MANIFESTS[resolvedRole] : "/manifest.json";
}

export function syncManifestHref(pathname, role) {
  if (typeof document === "undefined") {
    return;
  }

  const href = manifestHrefForContext(pathname, role);
  const manifestLink = document.querySelector("link[rel='manifest']") ?? document.createElement("link");

  manifestLink.setAttribute("rel", "manifest");
  manifestLink.setAttribute("href", href);

  if (!manifestLink.parentNode) {
    document.head.appendChild(manifestLink);
  }
}

export function isPushMessagingConfigured() {
  return Boolean(readFirebaseMessagingConfig());
}

export function getFirebaseMessagingConfig() {
  return readFirebaseMessagingConfig();
}

export async function registerChopBoxServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  if (!serviceWorkerRegistrationPromise) {
    serviceWorkerRegistrationPromise = navigator.serviceWorker
      .register(serviceWorkerUrl(), { scope: "/" })
      .catch((error) => {
        console.error("Failed to register ChopBox service worker", error);
        serviceWorkerRegistrationPromise = null;
        return null;
      });
  }

  return serviceWorkerRegistrationPromise;
}
