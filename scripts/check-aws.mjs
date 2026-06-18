import { DynamoDBClient, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { GetCallerIdentityCommand, STSClient } from "@aws-sdk/client-sts";
import { loadEnvConfig } from "@next/env";

import { getAwsClientConfig, getAwsRegion } from "../lib/aws/runtime-config.js";

loadEnvConfig(process.cwd());

const region = getAwsRegion();
const requiredEnv = [
  "TRUESHORT_CATALOG_TABLE",
  "TRUESHORT_USERS_TABLE",
  "TRUESHORT_FEEDBACK_TABLE",
];

const missing = requiredEnv.filter((name) => !process.env[name]);

if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const config = getAwsClientConfig();
const dynamodb = new DynamoDBClient(config);
const sts = new STSClient(config);

async function describeTable(name) {
  const response = await dynamodb.send(new DescribeTableCommand({ TableName: name }));

  return {
    name,
    status: response.Table?.TableStatus,
    items: response.Table?.ItemCount ?? 0,
  };
}

function printCredentialHelp(error) {
  const name = error?.name ?? "Error";
  const message = error?.message ?? "Unknown AWS error";

  console.error(`${name}: ${message}`);
  console.error("");
  console.error("The Next.js server uses the normal AWS SDK credential chain.");
  console.error("For local development or non-AWS hosting, set these private app env vars:");
  console.error("  AWS_ACCESS_KEY_ID=...");
  console.error("  AWS_SECRET_ACCESS_KEY=...");
  console.error("  AWS_REGION=us-east-1");
  console.error("");
  console.error("For AWS-hosted deployments, attach the web runtime IAM policy to the hosting role.");
  console.error("Never expose these credentials to browser code or commit them to git.");
}

try {
  // This script intentionally uses the same SDK provider chain as the app server.
  const identity = await sts.send(new GetCallerIdentityCommand({}));
  const tables = await Promise.all([
    describeTable(process.env.TRUESHORT_CATALOG_TABLE),
    describeTable(process.env.TRUESHORT_USERS_TABLE),
    describeTable(process.env.TRUESHORT_FEEDBACK_TABLE),
  ]);

  console.log("AWS credentials: ok");
  console.log(`Account: ${identity.Account}`);
  console.log(`Identity: ${identity.Arn}`);
  console.log(`Region: ${region}`);
  console.log("DynamoDB tables:");
  for (const table of tables) {
    console.log(`- ${table.name}: ${table.status}, ${table.items} items`);
  }
} catch (error) {
  console.error("AWS health check failed.");
  printCredentialHelp(error);
  process.exit(1);
}
