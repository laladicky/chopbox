import { getCurrentAppOrigin, getPublicSiteUrl, isWebAppBuild } from "./appConfig.js";

export function getAppUrl() {
  return getCurrentAppOrigin();
}

export function getCanonicalSiteUrl() {
  return isWebAppBuild() ? getPublicSiteUrl() : getCurrentAppOrigin();
}

export function buildCanonicalUrl(pathname = "/") {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;

  try {
    return new URL(normalizedPath, `${getCanonicalSiteUrl()}/`).toString();
  } catch {
    return `${getCanonicalSiteUrl()}${normalizedPath}`;
  }
}
