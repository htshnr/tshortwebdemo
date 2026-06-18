// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EpisodeSelector } from "@/components/trueshort/episode-selector";
import { WATCH_VIDEO_PAUSE_EVENT } from "@/lib/watch-events";

describe("EpisodeSelector premium paywall", () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.append(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    document.body.style.overflow = "";
  });

  it("portals a viewport-safe dialog to the document body", async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <EpisodeSelector
          posterShows={[
            {
              coverImageUrl: "/ember-line.jpg",
              slug: "ember-line",
              title: "Ember Line",
            },
          ]}
          showSlug="ember-line"
          showTitle="Ember Line"
        />
      );
    });

    const premiumEpisodeButton = container.querySelector(
      'button[aria-label="Episode 2, premium episode"]'
    );
    let pauseRequestedBeforeDialog = false;
    let pauseRequestDetail;

    window.addEventListener(
      WATCH_VIDEO_PAUSE_EVENT,
      (event) => {
        pauseRequestedBeforeDialog = !document.body.querySelector('[role="dialog"]');
        pauseRequestDetail = event.detail;
      },
      { once: true }
    );

    await act(async () => {
      premiumEpisodeButton.focus();
      premiumEpisodeButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const dialog = document.body.querySelector('[role="dialog"]');

    expect(dialog).not.toBeNull();
    expect(pauseRequestedBeforeDialog).toBe(true);
    expect(pauseRequestDetail).toEqual({ showSlug: "ember-line" });
    expect(dialog.closest(".premium-paywall-overlay")?.parentElement).toBe(document.body);
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.style.overflow).toBe("hidden");
    expect(dialog.getAttribute("aria-labelledby")).toBe("premium-paywall-title");
    expect(dialog.textContent).toContain("Binge to your heart's content");
    expect(dialog.textContent).toContain("Episode 2 is ready");

    const monthlyPlan = dialog.querySelector('[role="radio"]:first-of-type');
    const weeklyPlan = dialog.querySelector('[role="radio"]:last-of-type');

    expect(monthlyPlan.getAttribute("aria-checked")).toBe("true");
    expect(dialog.textContent).toContain("Start 3-day free trial");

    await act(async () => {
      weeklyPlan.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(weeklyPlan.getAttribute("aria-checked")).toBe("true");
    expect(dialog.textContent).toContain("Unlock weekly access");

    await act(async () => {
      dialog
        .querySelector('button[aria-label="Close premium modal"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(premiumEpisodeButton);
  });
});
