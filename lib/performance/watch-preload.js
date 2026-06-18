const warmedVideos = new Map();
const connectedOrigins = new Set();

function preconnect(url) {
  if (typeof document === "undefined" || !url) {
    return;
  }

  let origin;

  try {
    origin = new URL(url).origin;
  } catch {
    return;
  }

  if (connectedOrigins.has(origin)) {
    return;
  }

  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = origin;
  link.crossOrigin = "anonymous";
  document.head.appendChild(link);
  connectedOrigins.add(origin);
}

export function warmWatchVideo(src) {
  if (typeof document === "undefined" || !src || warmedVideos.has(src)) {
    return;
  }

  preconnect(src);

  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  video.playsInline = true;
  video.src = src;
  video.load();

  warmedVideos.set(src, video);
}

export function warmWatchIntent(router, href, videoSrc) {
  router.prefetch(href);
  warmWatchVideo(videoSrc);
}
