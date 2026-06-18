// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getHydratedRecommendationContext,
  mergeFeedback,
  setAuthenticatedIdentity,
} from "@/lib/feedback/client";

describe("feedback client hydration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    setAuthenticatedIdentity({
      email: "viewer@example.com",
      userId: "user_123",
    });
  });

  it("keeps the newer rating when local and persisted feedback overlap", () => {
    expect(
      mergeFeedback(
        {
          "iron-veil": {
            opinion: "negative",
            at: "2026-06-16T11:00:00.000Z",
          },
        },
        {
          "iron-veil": {
            opinion: "loved",
            at: "2026-06-16T10:00:00.000Z",
          },
          "heirs-of-war": {
            opinion: "meh",
            at: "2026-06-15T10:00:00.000Z",
          },
        }
      )
    ).toEqual({
      "iron-veil": {
        opinion: "negative",
        at: "2026-06-16T11:00:00.000Z",
      },
      "heirs-of-war": {
        opinion: "meh",
        at: "2026-06-15T10:00:00.000Z",
      },
    });
  });

  it("hydrates persisted ratings into the recommendation context and local storage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          feedback: {
            "iron-veil": {
              opinion: "loved",
              text: "Great",
              at: "2026-06-16T10:00:00.000Z",
            },
          },
        }),
      })
    );

    const context = await getHydratedRecommendationContext([
      "iron-veil",
      "heirs-of-war",
    ]);

    expect(context).toEqual({
      feedback: {
        "iron-veil": {
          opinion: "loved",
          text: "Great",
          at: "2026-06-16T10:00:00.000Z",
        },
      },
    });
    expect(fetch).toHaveBeenCalledWith("/api/feedback", {
      cache: "no-store",
      signal: undefined,
    });
    expect(
      JSON.parse(
        window.localStorage.getItem(
          "trueshort.recommendations.user_123.feedback"
        )
      )
    ).toEqual(context.feedback);
  });
});
