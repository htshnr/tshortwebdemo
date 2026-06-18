import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

const feedback = vi.hoisted(() => ({
  listLatestFeedbackForUser: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getSession: auth.getSession,
}));

vi.mock("@/lib/feedback/dynamodb", () => ({
  listLatestFeedbackForUser: feedback.listLatestFeedbackForUser,
}));

vi.mock("@/lib/aws/clients", () => ({
  createDynamoDocumentClient: () => ({
    send: vi.fn(),
  }),
}));

vi.mock("@aws-sdk/lib-dynamodb", () => {
  class PutCommand {
    constructor(input) {
      this.input = input;
    }
  }

  return { PutCommand };
});

async function importRoute() {
  vi.resetModules();
  vi.stubEnv("TRUESHORT_FEEDBACK_TABLE", "feedback");
  auth.getSession.mockReset();
  feedback.listLatestFeedbackForUser.mockReset();
  return import("@/app/api/feedback/route");
}

describe("feedback route", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "us-east-1");
  });

  it("requires a signed viewer to read persisted feedback", async () => {
    const { GET } = await importRoute();
    auth.getSession.mockResolvedValueOnce(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      ok: false,
      error: "Sign in to load feedback.",
    });
    expect(feedback.listLatestFeedbackForUser).not.toHaveBeenCalled();
  });

  it("returns the signed viewer's latest feedback", async () => {
    const { GET } = await importRoute();
    auth.getSession.mockResolvedValueOnce({
      email: "viewer@example.com",
      userId: "user_123",
    });
    feedback.listLatestFeedbackForUser.mockResolvedValueOnce({
      "iron-veil": {
        opinion: "loved",
        text: "Great",
        at: "2026-06-16T10:00:00.000Z",
      },
    });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      feedback: {
        "iron-veil": {
          opinion: "loved",
          text: "Great",
          at: "2026-06-16T10:00:00.000Z",
        },
      },
    });
    expect(feedback.listLatestFeedbackForUser).toHaveBeenCalledWith("user_123");
  });
});
