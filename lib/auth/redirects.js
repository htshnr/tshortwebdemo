const FALLBACK_PATH = "/";
const SAFE_ORIGIN = "https://trueshort.local";

export function safeNextPath(value, fallback = FALLBACK_PATH) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }

  try {
    const url = new URL(value, SAFE_ORIGIN);

    if (url.origin !== SAFE_ORIGIN) {
      return fallback;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function loginRedirectPath(nextPath = FALLBACK_PATH) {
  const safePath = safeNextPath(nextPath);

  if (safePath === FALLBACK_PATH) {
    return "/login";
  }

  return `/login?next=${encodeURIComponent(safePath)}`;
}
