import "server-only";

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import {
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

import { createDynamoDocumentClient } from "@/lib/aws/clients";

function tableName() {
  const value = process.env.TRUESHORT_USERS_TABLE;

  if (!value) {
    throw new Error("TRUESHORT_USERS_TABLE is required.");
  }

  return value;
}

const client = createDynamoDocumentClient();

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid credentials.");
    this.name = "InvalidCredentialsError";
  }
}

function hashPassword(password, salt) {
  // For a real public launch, move password auth to Cognito/Auth.js or replace this with Argon2.
  return createHash("sha256").update(`${salt}:${password}`).digest("hex");
}

function matchesPassword(password, user) {
  if (!user?.passwordHash || !user?.passwordSalt) {
    return false;
  }

  const actual = Buffer.from(user.passwordHash, "hex");
  const expected = Buffer.from(hashPassword(password, user.passwordSalt), "hex");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function cleanEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

export async function getUserByEmail(email) {
  // EmailIndex supports login lookups without scanning the users table.
  const response = await client.send(
    new QueryCommand({
      TableName: tableName(),
      IndexName: "EmailIndex",
      KeyConditionExpression: "email = :email",
      ExpressionAttributeValues: {
        ":email": cleanEmail(email),
      },
      Limit: 1,
    })
  );

  return response.Items?.[0] ?? null;
}

export async function createOrUpdateViewer({ email, password }) {
  const normalizedEmail = cleanEmail(email);
  const now = new Date().toISOString();
  const existing = await getUserByEmail(normalizedEmail);

  if (existing) {
    if (!matchesPassword(password, existing)) {
      throw new InvalidCredentialsError();
    }

    // Reusing an existing account keeps history and recommendations tied to the same user id.
    await client.send(
      new UpdateCommand({
        TableName: tableName(),
        Key: {
          userId: existing.userId,
        },
        UpdateExpression: "SET lastLoginAt = :now, loginCount = if_not_exists(loginCount, :zero) + :one",
        ExpressionAttributeValues: {
          ":now": now,
          ":one": 1,
          ":zero": 0,
        },
      })
    );

    return {
      ...existing,
      lastLoginAt: now,
    };
  }

  const salt = randomUUID();
  const user = {
    userId: `user_${randomUUID()}`,
    email: normalizedEmail,
    passwordHash: hashPassword(password, salt),
    passwordSalt: salt,
    accountType: "viewer",
    createdAt: now,
    lastLoginAt: now,
    loginCount: 1,
  };

  await client.send(
    new PutCommand({
      TableName: tableName(),
      Item: user,
      ConditionExpression: "attribute_not_exists(userId)",
    })
  );

  return user;
}

export async function grantPremiumAccess({
  episode,
  plan,
  showSlug,
  showTitle,
  userId,
}) {
  const now = new Date().toISOString();
  const access = {
    grantedAt: now,
    lastEpisode: Number.isFinite(Number(episode)) ? Number(episode) : null,
    plan: String(plan ?? "weekly_best"),
    showSlug: String(showSlug ?? ""),
    showTitle: String(showTitle ?? ""),
    status: "active",
  };

  await client.send(
    new UpdateCommand({
      TableName: tableName(),
      Key: {
        userId,
      },
      ConditionExpression: "attribute_exists(userId)",
      UpdateExpression: [
        "SET premiumAccess = :access",
        "premiumPlan = :plan",
        "premiumStatus = :status",
        "premiumUpdatedAt = :now",
        "premiumStartedAt = if_not_exists(premiumStartedAt, :now)",
      ].join(", "),
      ExpressionAttributeValues: {
        ":access": access,
        ":now": now,
        ":plan": access.plan,
        ":status": access.status,
      },
      ReturnValues: "ALL_NEW",
    })
  );

  return access;
}
