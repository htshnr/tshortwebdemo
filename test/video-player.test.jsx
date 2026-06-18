// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VideoPlayer } from "@/components/trueshort/video-player";

vi.mock("@videojs/react", () => ({
  createPlayer: () => ({
    Provider: ({ children }) => children,
  }),
}));

vi.mock("@videojs/react/video", async () => {
  const { forwardRef } = await import("react");

  return {
    Video: forwardRef(function MockVideo(props, ref) {
      return <video ref={ref} {...props} />;
    }),
    VideoSkin: ({ children, className }) => (
      <div className={className}>{children}</div>
    ),
    videoFeatures: {},
  };
});

vi.mock("@/lib/feedback/client", () => ({
  submitPostWatchFeedback: vi.fn(),
}));

describe("VideoPlayer", () => {
  let container;
  let root;
  let requestAnimationFrameSpy;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.append(container);
    requestAnimationFrameSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        callback();
        return 1;
      });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    document.body.style.overflow = "";
    delete document.fullscreenElement;
    delete document.exitFullscreen;
    delete document.webkitExitFullscreen;
    delete document.webkitFullscreenElement;
    vi.restoreAllMocks();
  });

  it("exits fullscreen before showing post-watch feedback", async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <VideoPlayer
          poster="/poster.jpg"
          showSlug="ember-line"
          src="/video.mp4"
          title="Ember Line"
        />
      );
    });

    const video = container.querySelector("video");
    const fullscreenElement = container.querySelector(".trueshort-player");
    const exitFullscreen = vi.fn(async () => {
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        value: null,
      });
      expect(document.body.querySelector(".post-watch-overlay")).toBeNull();
    });

    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: fullscreenElement,
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreen,
    });

    await act(async () => {
      video.dispatchEvent(new Event("ended", { bubbles: true }));
      await Promise.resolve();
    });

    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(fullscreenElement.querySelector(".post-watch-overlay")).not.toBeNull();
    expect(fullscreenElement.querySelector(".post-watch-overlay")?.parentElement).toBe(
      fullscreenElement
    );
    expect(document.body.querySelector(".post-watch-overlay")).toBe(
      fullscreenElement.querySelector(".post-watch-overlay")
    );
    expect(requestAnimationFrameSpy).toHaveBeenCalled();
  });

  it("keeps the watch frame fixed while allowing portrait videos to fit inside it", async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <VideoPlayer
          poster="/poster.jpg"
          showSlug="mogwarts"
          src="/trailers/mogwarts.mp4"
          title="Mogwarts"
        />
      );
    });

    const player = container.querySelector(".trueshort-player");

    expect(player.className).toContain("aspect-video");
    expect(player.getAttribute("style")).toBeNull();
  });
});
