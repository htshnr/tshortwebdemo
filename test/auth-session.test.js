import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = {
  delete: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

describe("auth session", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("TRUESHORT_AUTH_SECRET", "test-secret-with-enough-entropy");
    vi.stubEnv("NODE_ENV", "test");
    cookieStore.delete.mockReset();
    cookieStore.get.mockReset();
    cookieStore.set.mockReset();
  });

  it("creates signed session tokens and rejects tampering", async () => {
    const { createSessionToken, verifySessionToken } = await import("@/lib/auth/session");
    const token = createSessionToken({
      email: "viewer@example.com",
      userId: "user_123",
    });

    expect(verifySessionToken(token)).toMatchObject({
      email: "viewer@example.com",
      userId: "user_123",
    });

    const [payload, signature] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        email: "attacker@example.com",
        exp: Math.floor(Date.now() / 1000) + 60,
        userId: "user_123",
      })
    ).toString("base64url");

    expect(verifySessionToken(`${tamperedPayload}.${signature}`)).toBeNull();
    expect(verifySessionToken(`${payload}.bad-signature`)).toBeNull();
  });

  it("sets httpOnly secure cookies in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { setSessionCookie, SESSION_COOKIE } = await import("@/lib/auth/session");

    await setSessionCookie({
      email: "viewer@example.com",
      userId: "user_123",
    });

    expect(cookieStore.set).toHaveBeenCalledWith(
      SESSION_COOKIE,
      expect.any(String),
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        secure: true,
      })
    );
  });

  it("requires an auth secret in every runtime", async () => {
    vi.stubEnv("TRUESHORT_AUTH_SECRET", "");
    const { createSessionToken } = await import("@/lib/auth/session");

    expect(() =>
      createSessionToken({
        email: "viewer@example.com",
        userId: "user_123",
      })
    ).toThrow("TRUESHORT_AUTH_SECRET is required.");
  });
});
