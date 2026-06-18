import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { proxy } from "@/proxy";

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

function sessionCookie({ email = "viewer@trueshort.test", userId = "user_123" } = {}) {
  const payload = base64url(
    JSON.stringify({
      email,
      exp: Math.floor(Date.now() / 1000) + 60,
      userId,
    })
  );
  const signature = createHmac("sha256", process.env.TRUESHORT_AUTH_SECRET)
    .update(payload)
    .digest("base64url");

  return `trueshort_session=${payload}.${signature}`;
}

function request(path, cookie) {
  return new NextRequest(`https://trueshort.test${path}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy auth routing", () => {
  it("redirects protected pages without a session cookie", async () => {
    const response = await proxy(request("/watch/heirs-of-war"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://trueshort.test/login?next=%2Fwatch%2Fheirs-of-war"
    );
  });

  it("redirects the home page to clean login without a redundant next query", async () => {
    const response = await proxy(request("/"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://trueshort.test/login");
  });

  it("does not bounce login just because a stale cookie exists", async () => {
    const response = await proxy(request("/login", "trueshort_session=stale"));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("redirects authenticated visitors away from login", async () => {
    vi.stubEnv("TRUESHORT_AUTH_SECRET", "test-secret-with-enough-entropy");

    const response = await proxy(request("/login?next=%2Fcms", sessionCookie()));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://trueshort.test/");
  });
});
