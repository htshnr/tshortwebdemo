// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/shader-lines", () => ({
  ShaderAnimation: () => <div data-testid="shader-animation" />,
}));

import { IntroSplash } from "@/components/trueshort/intro-splash";

describe("IntroSplash", () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    delete window.__trueshortIntroComplete;
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([]);
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: false });
    container = document.createElement("div");
    document.body.append(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    delete window.__trueshortIntroComplete;
    vi.restoreAllMocks();
  });

  it("skips the splash when the homepage is restored from browser history", () => {
    act(() => {
      root = createRoot(container);
      root.render(<IntroSplash />);
    });

    expect(container.querySelector(".trueshort-intro")).not.toBeNull();

    const event = new Event("pageshow");
    Object.defineProperty(event, "persisted", {
      configurable: true,
      value: true,
    });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(window.__trueshortIntroComplete).toBe(true);
    expect(container.querySelector(".trueshort-intro")).toBeNull();
  });
});
