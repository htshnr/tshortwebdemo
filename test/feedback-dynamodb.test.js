import { beforeEach, describe, expect, it, vi } from "vitest";

const dynamo = vi.hoisted(() => ({
  send: vi.fn(),
}));

vi.mock("@/lib/aws/clients", () => ({
  createDynamoDocumentClient: () => dynamo,
}));

vi.mock("@aws-sdk/lib-dynamodb", () => {
  class QueryCommand {
    constructor(input) {
      this.input = input;
    }
  }

  return { QueryCommand };
});

async function importFeedback() {
  vi.resetModules();
  vi.stubEnv("TRUESHORT_FEEDBACK_TABLE", "feedback");
  dynamo.send.mockReset();
  return import("@/lib/feedback/dynamodb");
}

describe("DynamoDB feedback data access", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "us-east-1");
  });

  it("queries the viewer index across pages and keeps the latest rating per show", async () => {
    const { listLatestFeedbackForUser } = await importFeedback();
    dynamo.send
      .mockResolvedValueOnce({
        Items: [
          {
            showSlug: "iron-veil",
            opinion: "loved",
            text: "Great",
            createdAt: "2026-06-16T10:00:00.000Z",
          },
        ],
        LastEvaluatedKey: {
          feedbackId: "feedback_1",
          userId: "user_123",
          createdAt: "2026-06-16T10:00:00.000Z",
        },
      })
      .mockResolvedValueOnce({
        Items: [
          {
            showSlug: "iron-veil",
            opinion: "negative",
            createdAt: "2026-06-15T10:00:00.000Z",
          },
          {
            showSlug: "heirs-of-war",
            opinion: "meh",
            createdAt: "2026-06-14T10:00:00.000Z",
          },
        ],
      });

    const feedback = await listLatestFeedbackForUser("user_123");

    expect(feedback).toEqual({
      "heirs-of-war": {
        opinion: "meh",
        text: "",
        at: "2026-06-14T10:00:00.000Z",
      },
      "iron-veil": {
        opinion: "loved",
        text: "Great",
        at: "2026-06-16T10:00:00.000Z",
      },
    });
    expect(dynamo.send).toHaveBeenCalledTimes(2);
    expect(dynamo.send.mock.calls[0][0].input).toMatchObject({
      TableName: "feedback",
      IndexName: "UserFeedbackIndex",
      KeyConditionExpression: "userId = :userId",
      ExpressionAttributeValues: {
        ":userId": "user_123",
      },
      ScanIndexForward: false,
    });
    expect(dynamo.send.mock.calls[1][0].input.ExclusiveStartKey).toEqual({
      feedbackId: "feedback_1",
      userId: "user_123",
      createdAt: "2026-06-16T10:00:00.000Z",
    });
  });
});
