"use client";

const USER_KEY = "trueshort.user.id";
const FEEDBACK_CHANGED_EVENT = "trueshort:feedback-changed";

export { FEEDBACK_CHANGED_EVENT };

function randomId(prefix) {
  const id =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  return `${prefix}_${id}`;
}

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
  }
}

function safeStorageRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
  }
}

function safeJsonParse(value, fallback = null) {
  if (!value) {
    return fallback;
  }

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function getPreferenceIdentity() {
  if (typeof window === "undefined") {
    return "server";
  }

  let userId = safeStorageGet(USER_KEY);

  if (!userId) {
    userId = randomId("anon");
  }

  safeStorageSet(USER_KEY, userId);

  return userId;
}

function feedbackStorageKey() {
  return `trueshort.recommendations.${getPreferenceIdentity()}.feedback`;
}

function timestamp(value) {
  const parsed = Date.parse(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

export function mergeFeedback(localFeedback = {}, persistedFeedback = {}) {
  const merged = { ...persistedFeedback };

  for (const [showSlug, localRating] of Object.entries(localFeedback)) {
    const persistedRating = persistedFeedback[showSlug];

    if (!persistedRating || timestamp(localRating?.at) >= timestamp(persistedRating?.at)) {
      merged[showSlug] = localRating;
    }
  }

  return merged;
}

function notifyFeedbackChanged(detail = {}) {
  try {
    window.dispatchEvent(new CustomEvent(FEEDBACK_CHANGED_EVENT, { detail }));
  } catch {
  }
}

export function setAuthenticatedIdentity(user) {
  if (typeof window === "undefined" || !user?.userId) {
    return;
  }

  safeStorageSet(USER_KEY, user.userId);
  safeStorageSet(
    "trueshort.auth.user",
    JSON.stringify({
      email: user.email,
      userId: user.userId,
    })
  );
}

export function clearAuthenticatedIdentity() {
  if (typeof window === "undefined") {
    return;
  }

  safeStorageRemove(USER_KEY);
  safeStorageRemove("trueshort.auth.user");
}

export function rememberPostWatchFeedback({ showSlug, opinion, feedbackText }) {
  if (typeof window === "undefined" || !showSlug || !opinion) {
    return;
  }

  const feedback = safeJsonParse(safeStorageGet(feedbackStorageKey()), {});

  feedback[showSlug] = {
    opinion,
    text: feedbackText,
    at: new Date().toISOString(),
  };

  safeStorageSet(feedbackStorageKey(), JSON.stringify(feedback));
  notifyFeedbackChanged({ showSlug, source: "feedback" });
}

export function getRecommendationContext(showSlugs = []) {
  if (typeof window === "undefined") {
    return { feedback: {} };
  }

  const knownSlugs = new Set(showSlugs);
  const feedback = safeJsonParse(safeStorageGet(feedbackStorageKey()), {});

  if (!knownSlugs.size) {
    return { feedback };
  }

  return {
    feedback: Object.fromEntries(
      Object.entries(feedback).filter(([showSlug]) => knownSlugs.has(showSlug))
    ),
  };
}

export async function getHydratedRecommendationContext(showSlugs = [], options = {}) {
  const localContext = getRecommendationContext(showSlugs);

  try {
    const response = await fetch("/api/feedback", {
      cache: "no-store",
      signal: options.signal,
    });

    if (!response.ok) {
      return localContext;
    }

    const payload = await response.json();
    const mergedFeedback = mergeFeedback(localContext.feedback, payload.feedback);

    safeStorageSet(feedbackStorageKey(), JSON.stringify(mergedFeedback));
    return getRecommendationContext(showSlugs);
  } catch {
    return localContext;
  }
}

export function submitPostWatchFeedback(payload) {
  if (typeof window === "undefined") {
    return;
  }

  rememberPostWatchFeedback(payload);

  fetch("/api/feedback", {
    method: "POST",
    body: JSON.stringify(payload),
    headers: {
      "content-type": "application/json",
    },
    keepalive: true,
  }).catch(() => {});
}
