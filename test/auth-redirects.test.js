import { describe, expect, it } from "vitest";

import { loginRedirectPath, safeNextPath } from "@/lib/auth/redirects";

describe("auth redirect helpers", () => {
  it("keeps same-app relative paths including query strings", () => {
    expect(safeNextPath("/watch/iron-veil?episode=2#player")).toBe(
      "/watch/iron-veil?episode=2#player"
    );
  });

  it("falls back for absolute, protocol-relative, and malformed destinations", () => {
    expect(safeNextPath("https://evil.test/watch")).toBe("/");
    expect(safeNextPath("//evil.test/watch")).toBe("/");
    expect(safeNextPath("watch/iron-veil")).toBe("/");
  });

  it("builds encoded login redirects for server guards", () => {
    expect(loginRedirectPath("/watch/iron-veil?episode=2")).toBe(
      "/login?next=%2Fwatch%2Firon-veil%3Fepisode%3D2"
    );
  });

  it("omits the next query for the default home destination", () => {
    expect(loginRedirectPath("/")).toBe("/login");
  });
});
