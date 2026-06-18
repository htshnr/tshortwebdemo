import { describe, expect, it } from "vitest";

import {
  TRAILER_ALIASES,
  resolveTrailerAlias,
} from "@/lib/trailer-aliases.mjs";
import {
  getAvailableTrailerVideos,
  isAvailableTrailerVideo,
} from "@/lib/trailer-videos";

describe("trailer aliases", () => {
  it("resolves duplicate legacy paths to the canonical media asset", () => {
    expect(resolveTrailerAlias("/trailers/heirs-of-war.mp4")).toBe(
      "/trailers/redline-parlor.mp4"
    );
    expect(resolveTrailerAlias("/trailers/iron-veil.mp4")).toBe(
      "/trailers/iron-veil.mp4"
    );
  });

  it("keeps legacy trailer paths available to CMS validation", async () => {
    const videos = await getAvailableTrailerVideos();

    for (const aliasPath of Object.keys(TRAILER_ALIASES)) {
      expect(videos.some((video) => video.path === aliasPath)).toBe(true);
      expect(await isAvailableTrailerVideo(aliasPath)).toBe(true);
    }
  });
});
