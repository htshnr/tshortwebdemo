import { beforeEach, describe, expect, it, vi } from "vitest";

const users = vi.hoisted(() => {
  class InvalidCredentialsError extends Error {
    constructor() {
      super("Invalid credentials.");
      this.name = "InvalidCredentialsError";
    }
  }

  return {
    InvalidCredentialsError,
    createOrUpdateViewer: vi.fn(),
  };
});

const session = vi.hoisted(() => ({
  setSessionCookie: vi.fn(),
}));

vi.mock("@/lib/auth/users", () => users);
vi.mock("@/lib/auth/session", () => session);

function loginRequest(body) {
  return new Request("https://trueshort.test/api/auth/login", {
    body: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
    },
    method: "POST",
  });
}

async function importRoute() {
  vi.resetModules();
  users.createOrUpdateViewer.mockReset();
  session.setSessionCookie.mockReset();
  return import("@/app/api/auth/login/route");
}

describe("auth login route", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "us-east-1");
  });

  it("sets a session cookie after a successful login", async () => {
    const { POST } = await importRoute();
    const user = {
      email: "viewer@example.com",
      userId: "user_123",
    };
    users.createOrUpdateViewer.mockResolvedValueOnce(user);

    const response = await POST(
      loginRequest({
        email: "viewer@example.com",
        password: "correct-password",
      })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      user,
    });
    expect(session.setSessionCookie).toHaveBeenCalledWith(user);
  });

  it("returns 401 for wrong existing-account credentials without setting a session", async () => {
    const { POST } = await importRoute();
    users.createOrUpdateViewer.mockRejectedValueOnce(new users.InvalidCredentialsError());

    const response = await POST(
      loginRequest({
        email: "viewer@example.com",
        password: "wrong-password",
      })
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      ok: false,
      error: "Enter a valid email and password.",
    });
    expect(session.setSessionCookie).not.toHaveBeenCalled();
  });
});
