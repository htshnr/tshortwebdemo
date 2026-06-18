import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dynamo = vi.hoisted(() => ({
  send: vi.fn(),
}));

vi.mock("@/lib/aws/clients", () => ({
  createDynamoDocumentClient: () => dynamo,
}));

vi.mock("@aws-sdk/lib-dynamodb", () => {
  class Command {
    constructor(input) {
      this.input = input;
    }
  }

  return {
    PutCommand: Command,
    QueryCommand: Command,
    UpdateCommand: Command,
  };
});

function passwordHash(password, salt) {
  return createHash("sha256").update(`${salt}:${password}`).digest("hex");
}

async function importUsers() {
  vi.resetModules();
  vi.stubEnv("TRUESHORT_USERS_TABLE", "users");
  dynamo.send.mockReset();
  return import("@/lib/auth/users");
}

describe("auth users data access", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "us-east-1");
  });

  it("updates an existing viewer only when the password matches", async () => {
    const { createOrUpdateViewer } = await importUsers();
    const salt = "salt_123";
    const existingUser = {
      email: "viewer@example.com",
      passwordHash: passwordHash("correct-password", salt),
      passwordSalt: salt,
      userId: "user_123",
    };

    dynamo.send
      .mockResolvedValueOnce({ Items: [existingUser] })
      .mockResolvedValueOnce({});

    const user = await createOrUpdateViewer({
      email: "viewer@example.com",
      password: "correct-password",
    });

    expect(user).toMatchObject({
      email: "viewer@example.com",
      userId: "user_123",
    });
    expect(dynamo.send).toHaveBeenCalledTimes(2);
    expect(dynamo.send.mock.calls[1][0].input).toMatchObject({
      Key: {
        userId: "user_123",
      },
      TableName: "users",
    });
  });

  it("rejects wrong passwords for existing viewers before updating login metadata", async () => {
    const { InvalidCredentialsError, createOrUpdateViewer } = await importUsers();
    const salt = "salt_123";

    dynamo.send.mockResolvedValueOnce({
      Items: [
        {
          email: "viewer@example.com",
          passwordHash: passwordHash("correct-password", salt),
          passwordSalt: salt,
          userId: "user_123",
        },
      ],
    });

    await expect(
      createOrUpdateViewer({
        email: "viewer@example.com",
        password: "wrong-password",
      })
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(dynamo.send).toHaveBeenCalledTimes(1);
  });

  it("grants premium access on the viewer record", async () => {
    const { grantPremiumAccess } = await importUsers();
    dynamo.send.mockResolvedValueOnce({});

    const access = await grantPremiumAccess({
      episode: 8,
      plan: "trial",
      showSlug: "iron-veil",
      showTitle: "Iron Veil",
      userId: "user_123",
    });

    expect(access).toMatchObject({
      lastEpisode: 8,
      plan: "trial",
      showSlug: "iron-veil",
      showTitle: "Iron Veil",
      status: "active",
    });
    expect(dynamo.send.mock.calls[0][0].input).toMatchObject({
      ExpressionAttributeValues: {
        ":access": access,
        ":plan": "trial",
        ":status": "active",
      },
      ConditionExpression: "attribute_exists(userId)",
      Key: {
        userId: "user_123",
      },
      ReturnValues: "ALL_NEW",
      TableName: "users",
      UpdateExpression:
        "SET premiumAccess = :access, premiumPlan = :plan, premiumStatus = :status, premiumUpdatedAt = :now, premiumStartedAt = if_not_exists(premiumStartedAt, :now)",
    });
    expect(dynamo.send.mock.calls[0][0].input.ExpressionAttributeValues[":now"]).toEqual(
      expect.any(String)
    );
  });
});
