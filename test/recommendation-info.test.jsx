// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { RecommendationInfo } from "@/components/trueshort/recommendation-info";

describe("RecommendationInfo", () => {
  let container;
  let root;
  let matchMedia;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.append(container);
    matchMedia = false;
    window.matchMedia = (query) => ({
      matches: query.includes("(hover: hover)") ? matchMedia : !matchMedia,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    });
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
  });

  it("does not render on touch-style devices", () => {
    act(() => {
      root = createRoot(container);
      root.render(<RecommendationInfo />);
    });

    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
  });

  it("opens by hover on desktop-style devices and ignores click toggles", () => {
    matchMedia = true;

    act(() => {
      root = createRoot(container);
      root.render(<RecommendationInfo />);
    });

    const rootElement = container.firstElementChild;
    const button = container.querySelector("button");
    const tooltip = container.querySelector('[role="tooltip"]');

    act(() => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(tooltip.dataset.open).toBe("false");

    act(() => {
      rootElement.dispatchEvent(
        new PointerEvent("pointerover", {
          bubbles: true,
          pointerType: "mouse",
        })
      );
    });

    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(tooltip.dataset.open).toBe("true");

    act(() => {
      rootElement.dispatchEvent(
        new PointerEvent("pointerout", {
          bubbles: true,
          pointerType: "mouse",
        })
      );
    });

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(tooltip.dataset.open).toBe("false");
  });
});
