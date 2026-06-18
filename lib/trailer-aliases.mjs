export const TRAILER_ALIASES = {
  "/trailers/crown-and-bone.mp4": "/trailers/redline-parlor.mp4",
  "/trailers/heirs-of-war.mp4": "/trailers/redline-parlor.mp4",
  "/trailers/pearl-switch.mp4": "/trailers/redline-parlor.mp4",
};

export function resolveTrailerAlias(value) {
  return TRAILER_ALIASES[value] ?? value;
}
