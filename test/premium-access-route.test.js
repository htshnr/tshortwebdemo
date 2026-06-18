import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

const users = vi.hoisted(() => ({
  grantPremiumAccess: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getSession: auth.getSession,
}));

vi.mock("@/lib/auth/users", () => ({
  grantPremiumAccess: users.grantPremiumAccess,
}));

function premiumRequest(body) {
  return new Request("https://trueshort.test/api/me/premium-access", {
    body: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
    },
    method: "POST",
  });
}

async function importRoute() {
  vi.resetModules();
  auth.getSession.mockReset();
  users.grantPremiumAccess.mockReset();
  return import("@/app/api/me/premium-access/route");
}

describe("premium access route", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "us-east-1");
  });

  it("requires a signed-in user before writing premium access", async () => {
    const { POST } = await importRoute();
    auth.getSession.mockResolvedValueOnce(null);

    const response = await POST(premiumRequest({ episode: 3 }));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      ok: false,
      error: "Sign in to unlock premium access.",
    });
    expect(users.grantPremiumAccess).not.toHaveBeenCalled();
  });

  it("writes premium access for the current user", async () => {
    const { POST } = await importRoute();
    const access = {
      plan: "weekly_best",
      status: "active",
    };
    auth.getSession.mockResolvedValueOnce({
      email: "viewer@example.com",
      userId: "user_123",
    });
    users.grantPremiumAccess.mockResolvedValueOnce(access);

    const response = await POST(
      premiumRequest({
        episode: 7,
        plan: "weekly_best",
        showSlug: "iron-veil",
        showTitle: "Iron Veil",
      })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, access });
    expect(users.grantPremiumAccess).toHaveBeenCalledWith({
      episode: 7,
      plan: "weekly_best",
      showSlug: "iron-veil",
      showTitle: "Iron Veil",
      userId: "user_123",
    });
  });

  it("returns a clean auth error when the signed session points at a missing user", async () => {
    const { POST } = await importRoute();
    const staleUserError = new Error("conditional check failed");
    staleUserError.name = "ConditionalCheckFailedException";
    auth.getSession.mockResolvedValueOnce({
      email: "viewer@example.com",
      userId: "user_missing",
    });
    users.grantPremiumAccess.mockRejectedValueOnce(staleUserError);

    const response = await POST(premiumRequest({ episode: 7 }));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      ok: false,
      error: "Your session is stale. Sign in again to unlock premium access.",
    });
  });
});
