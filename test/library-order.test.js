import { describe, expect, it } from "vitest";

import { orderLibraryShows } from "@/lib/library-order";

describe("orderLibraryShows", () => {
  it("places ranked shows first and preserves catalog order for unranked shows", () => {
    const shows = [
      { slug: "iron-veil" },
      { slug: "mogwarts", libraryRank: 0 },
      { slug: "crown-and-bone", libraryRank: 2 },
      { slug: "solar-waltz" },
    ];

    expect(orderLibraryShows(shows).map((show) => show.slug)).toEqual([
      "mogwarts",
      "crown-and-bone",
      "iron-veil",
      "solar-waltz",
    ]);
  });
});
