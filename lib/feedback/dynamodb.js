import "server-only";

import { QueryCommand } from "@aws-sdk/lib-dynamodb";

import { createDynamoDocumentClient } from "@/lib/aws/clients";

const USER_FEEDBACK_INDEX = "UserFeedbackIndex";
const client = createDynamoDocumentClient();

function tableName() {
  const value = process.env.TRUESHORT_FEEDBACK_TABLE;

  if (!value) {
    throw new Error("TRUESHORT_FEEDBACK_TABLE is required.");
  }

  return value;
}

export async function listLatestFeedbackForUser(userId) {
  const feedback = {};
  let ExclusiveStartKey;

  do {
    const response = await client.send(
      new QueryCommand({
        TableName: tableName(),
        IndexName: USER_FEEDBACK_INDEX,
        KeyConditionExpression: "userId = :userId",
        ExpressionAttributeValues: {
          ":userId": userId,
        },
        ExclusiveStartKey,
        ScanIndexForward: false,
      })
    );

    for (const item of response.Items ?? []) {
      if (!item.showSlug || feedback[item.showSlug]) {
        continue;
      }

      feedback[item.showSlug] = {
        opinion: item.opinion,
        text: item.text ?? "",
        at: item.createdAt,
      };
    }

    ExclusiveStartKey = response.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return feedback;
}
