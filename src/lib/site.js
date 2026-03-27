function normalizeUrl(value) {
  const normalized = String(value ?? "").trim();
  return normalized ? normalized.replace(/\/$/, "") : "";
}

export function getAppUrl() {
  const configured = normalizeUrl(import.meta.env.VITE_APP_URL);

  if (configured) {
    return configured;
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  throw new Error("Missing VITE_APP_URL");
}

export function getCanonicalSiteUrl() {
  const canonical = normalizeUrl(import.meta.env.VITE_SITE_URL);
  return canonical || getAppUrl();
}

export function buildCanonicalUrl(pathname = "/") {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;

  try {
    return new URL(normalizedPath, `${getCanonicalSiteUrl()}/`).toString();
  } catch {
    return `${getCanonicalSiteUrl()}${normalizedPath}`;
  }
}
