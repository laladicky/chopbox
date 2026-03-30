const ROLE_CACHE_STORAGE_KEY = "cbx-role";
const VALID_ROLES = new Set(["student", "vendor", "rider", "admin"]);

export function normalizeCachedRole(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return VALID_ROLES.has(normalized) ? normalized : "";
}

export function persistCachedRole(profile) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const normalizedRole = normalizeCachedRole(profile?.role);

    if (normalizedRole) {
      window.localStorage.setItem(ROLE_CACHE_STORAGE_KEY, normalizedRole);
      return;
    }

    window.localStorage.removeItem(ROLE_CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage failures so auth flow can continue.
  }
}

export function clearCachedRole() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(ROLE_CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage failures so sign-out can continue.
  }
}

export { ROLE_CACHE_STORAGE_KEY };
