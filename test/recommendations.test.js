import { describe, expect, it, vi } from "vitest";

import {
  getPersonalizedRecommendations,
  getSemanticallySimilarShows,
} from "@/lib/recommendations";
import { shows } from "@/test/fixtures/shows";

describe("recommendations", () => {
  it("ranks semantically similar live shows and excludes the current show", () => {
    const related = getSemanticallySimilarShows(shows, "heirs-of-war", { limit: 3 });

    expect(related).toHaveLength(3);
    expect(related.map((show) => show.slug)).not.toContain("heirs-of-war");
    expect(related.map((show) => show.slug)).not.toContain("hidden-cut");
    expect(related[0]).toMatchObject({
      slug: "winter-line",
      recommendationReason: "Closest to Heirs of War",
      recommendationRank: 1,
    });
    expect(related[0].recommendationScore).toBeGreaterThan(0);
  });

  it("uses recent post-watch ratings for visible explanations instead of stale seeds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-30T12:00:00.000Z"));

    const recommendations = getPersonalizedRecommendations(
      shows,
      {
        feedback: {
          "iron-veil": {
            opinion: "loved",
            at: "2026-05-30T11:30:00.000Z",
          },
          "heirs-of-war": {
            opinion: "loved",
            at: "2026-05-25T11:30:00.000Z",
          },
        },
      },
      { limit: 4 }
    );

    expect(recommendations.map((show) => show.slug)).not.toContain("hidden-cut");
    expect(recommendations[0].recommendationReason).not.toBe("Because you liked Heirs of War");
    expect(recommendations.find((show) => show.slug === "orchid-code")).toMatchObject({
      recommendationReason: "Because you liked Iron Veil",
    });
  });

  it("uses neutral activity copy for negative and non-loved personalization", () => {
    const recommendations = getPersonalizedRecommendations(
      shows,
      {
        feedback: {
          "iron-veil": {
            opinion: "negative",
            at: "2026-05-30T11:30:00.000Z",
          },
        },
      },
      { limit: 3 }
    );

    expect(recommendations).toHaveLength(3);
    expect(recommendations.every((show) => show.recommendationReason === "Based on your activity")).toBe(true);
  });

  it("falls back to popularity signals when the user has no history", () => {
    const recommendations = getPersonalizedRecommendations(shows, {}, { limit: 2 });

    expect(recommendations).toHaveLength(2);
    expect(recommendations.every((show) => show.recommendationReason === "Popular with Trueshort viewers")).toBe(true);
    expect(recommendations[0].recommendationScore).toBeGreaterThan(recommendations[1].recommendationScore);
  });
});
