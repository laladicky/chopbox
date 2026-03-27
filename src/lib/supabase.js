import { createClient } from "@supabase/supabase-js";
import { currentAppRole, isRoleAppBuild } from "./appConfig.js";
import { resolveInstallScope } from "./pwa.js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY");
}

function projectRefFromUrl(value) {
  try {
    return new URL(value).hostname.split(".")[0] ?? "";
  } catch {
    return "";
  }
}

const BASE_AUTH_STORAGE_KEY = (() => {
  const projectRef = projectRefFromUrl(supabaseUrl);
  return projectRef ? `sb-${projectRef}-auth-token` : "supabase.auth.token";
})();

const ROLE_SCOPES = ["student", "vendor", "rider", "admin", "web"];

function scopedAuthStorageKey(baseKey, pathname = window.location.pathname) {
  const scope = isRoleAppBuild()
    ? currentAppRole
    : resolveInstallScope(pathname);
  return scope ? `${baseKey}-${scope}` : baseKey;
}

function parseStoredSession(rawValue) {
  try {
    return rawValue ? JSON.parse(rawValue) : null;
  } catch {
    return null;
  }
}

const scopedAuthStorage = {
  getItem(key) {
    if (typeof window === "undefined") {
      return null;
    }

    return window.localStorage.getItem(scopedAuthStorageKey(key));
  },
  setItem(key, value) {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(scopedAuthStorageKey(key), value);
  },
  removeItem(key) {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.removeItem(scopedAuthStorageKey(key));
  },
};

export function syncSessionToInstallScope(session, pathname = window.location.pathname) {
  if (typeof window === "undefined" || !session?.user?.id) {
    return;
  }

  const targetKey = scopedAuthStorageKey(BASE_AUTH_STORAGE_KEY, pathname);
  const candidateKeys = [
    targetKey,
    BASE_AUTH_STORAGE_KEY,
    ...ROLE_SCOPES.map((scope) => `${BASE_AUTH_STORAGE_KEY}-${scope}`),
  ];
  const uniqueCandidateKeys = [...new Set(candidateKeys)];
  let matchingRawSession = "";

  for (const candidateKey of uniqueCandidateKeys) {
    const rawValue = window.localStorage.getItem(candidateKey);
    const storedSession = parseStoredSession(rawValue);

    if (storedSession?.user?.id === session.user.id) {
      matchingRawSession = rawValue;
      break;
    }
  }

  const nextRawValue = matchingRawSession || JSON.stringify(session);

  if (window.localStorage.getItem(targetKey) !== nextRawValue) {
    window.localStorage.setItem(targetKey, nextRawValue);
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    detectSessionInUrl: true,
    storageKey: BASE_AUTH_STORAGE_KEY,
    storage: scopedAuthStorage,
  },
});
