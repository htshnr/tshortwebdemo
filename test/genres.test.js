import { describe, expect, it } from "vitest";

import {
  genreIdentity,
  normalizeGenre,
  normalizeGenres,
  normalizeNewGenres,
} from "@/lib/genres";

describe("genre normalization", () => {
  it("title-cases every word and canonicalizes the remaining characters", () => {
    expect(normalizeGenre("dark comedy")).toBe("Dark Comedy");
    expect(normalizeGenre("SCI-FI")).toBe("Sci-Fi");
    expect(normalizeGenre("rock & ROLL")).toBe("Rock & Roll");
    expect(normalizeGenre("action/adventure")).toBe("Action/Adventure");
    expect(normalizeGenre("children's TV")).toBe("Children's Tv");
  });

  it("normalizes Unicode and whitespace into one idempotent canonical form", () => {
    const canonical = normalizeGenre("  ＳＣＩ‑ＦＩ \n drama  ");

    expect(canonical).toBe("Sci-Fi Drama");
    expect(normalizeGenre(canonical)).toBe(canonical);
    expect(normalizeGenre(normalizeGenre("ßETA"))).toBe(normalizeGenre("ßETA"));
    expect(genreIdentity("DARK COMEDY")).toBe(genreIdentity("dark comedy"));
  });

  it("trims, removes blanks, and deduplicates tags case-insensitively", () => {
    expect(
      normalizeGenres([
        " dark comedy ",
        "Dark Comedy",
        "",
        "SCI-FI",
        "sci-fi",
        "Sci‑Fi",
      ])
    ).toEqual(["Dark Comedy", "Sci-Fi"]);
  });

  it("excludes new tags that already exist regardless of capitalization", () => {
    expect(
      normalizeNewGenres(
        ["dark comedy", "SCI-FI", "mystery", "MYSTERY"],
        ["Dark Comedy", "Sci-Fi"],
      )
    ).toEqual(["Mystery"]);
  });
});
