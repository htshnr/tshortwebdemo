import "server-only";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

import { getAwsClientConfig, getAwsRegion } from "@/lib/aws/runtime-config";

export { getAwsRegion };

// Keep SDK construction centralized so retries, region selection, and future telemetry stay consistent.
export function createDynamoDbClient() {
  return new DynamoDBClient(getAwsClientConfig());
}

export function createDynamoDocumentClient() {
  return DynamoDBDocumentClient.from(createDynamoDbClient(), {
    marshallOptions: {
      // DynamoDB rejects undefined values; stripping them keeps sparse CMS payloads ergonomic.
      removeUndefinedValues: true,
    },
  });
}
