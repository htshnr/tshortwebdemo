import { randomUUID } from "node:crypto";
import { PutCommand } from "@aws-sdk/lib-dynamodb";

import { createDynamoDocumentClient } from "@/lib/aws/clients";
import { describeAwsError, isAwsAvailabilityError, logAwsServiceError } from "@/lib/aws-errors";
import { getSession } from "@/lib/auth/session";
import { listLatestFeedbackForUser } from "@/lib/feedback/dynamodb";

const client = createDynamoDocumentClient();
const ALLOWED_OPINIONS = new Set(["negative", "meh", "loved"]);

function cleanText(value) {
  return String(value ?? "").trim().slice(0, 2000);
}

function tableName() {
  return process.env.TRUESHORT_FEEDBACK_TABLE;
}

export async function GET() {
  const session = await getSession();

  if (!session) {
    return Response.json(
      { ok: false, error: "Sign in to load feedback." },
      { status: 401 }
    );
  }

  if (!tableName()) {
    return Response.json(
      { ok: false, error: "TRUESHORT_FEEDBACK_TABLE is required." },
      { status: 503 }
    );
  }

  try {
    const feedback = await listLatestFeedbackForUser(session.userId);
    return Response.json({ ok: true, feedback });
  } catch (error) {
    if (isAwsAvailabilityError(error)) {
      logAwsServiceError("feedback", error);
      return Response.json(
        { ok: false, error: "AWS feedback table unavailable.", detail: describeAwsError(error) },
        { status: 503 }
      );
    }

    console.error("Feedback load failed", error);
    return Response.json({ ok: false, error: "Feedback load failed." }, { status: 500 });
  }
}

export async function POST(request) {
  if (!tableName()) {
    return Response.json(
      { ok: false, error: "TRUESHORT_FEEDBACK_TABLE is required." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const showSlug = cleanText(body.showSlug);
    const opinion = cleanText(body.opinion);

    if (!showSlug || !ALLOWED_OPINIONS.has(opinion)) {
      return Response.json({ ok: false, error: "Invalid feedback." }, { status: 400 });
    }

    const session = await getSession();
    const createdAt = new Date().toISOString();

    await client.send(
      new PutCommand({
        TableName: tableName(),
        Item: {
          feedbackId: randomUUID(),
          showSlug,
          showTitle: cleanText(body.showTitle),
          opinion,
          text: cleanText(body.feedbackText),
          createdAt,
          userId: session?.userId ?? "anonymous",
          userEmail: session?.email,
        },
      })
    );

    return Response.json({ ok: true, createdAt });
  } catch (error) {
    if (isAwsAvailabilityError(error)) {
      logAwsServiceError("feedback", error);
      return Response.json(
        { ok: false, error: "AWS feedback table unavailable.", detail: describeAwsError(error) },
        { status: 503 }
      );
    }

    console.error("Feedback submit failed", error);
    return Response.json({ ok: false, error: "Feedback submit failed." }, { status: 500 });
  }
}
