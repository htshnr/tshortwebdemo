import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { loadEnvConfig } from "@next/env";

import { getAwsClientConfig } from "../lib/aws/runtime-config.js";
import { normalizeGenres } from "../lib/genres.js";

loadEnvConfig(process.cwd());

const SHOW_ENTITY = "SHOW";
const applyChanges = process.argv.includes("--apply");
const tableName = process.env.TRUESHORT_CATALOG_TABLE;

if (process.argv.includes("--help")) {
  console.log("Usage: bun run tags:migrate [--apply]");
  console.log("Runs as a dry-run unless --apply is provided.");
  process.exit(0);
}

if (!tableName) {
  console.error("TRUESHORT_CATALOG_TABLE is required.");
  process.exit(1);
}

const client = DynamoDBDocumentClient.from(
  new DynamoDBClient(getAwsClientConfig()),
  {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  },
);

function arraysEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

async function updateGenres(item, genres) {
  const hasGenres = Object.hasOwn(item, "genres");

  await client.send(
    new UpdateCommand({
      TableName: tableName,
      Key: {
        pk: item.pk,
        sk: item.sk,
      },
      ConditionExpression: hasGenres
        ? "#genres = :currentGenres"
        : "attribute_not_exists(#genres)",
      UpdateExpression: "SET #genres = :genres",
      ExpressionAttributeNames: {
        "#genres": "genres",
      },
      ExpressionAttributeValues: {
        ...(hasGenres ? { ":currentGenres": item.genres } : {}),
        ":genres": genres,
      },
    }),
  );
}

let exclusiveStartKey;
let scanned = 0;
let changed = 0;
let updated = 0;

do {
  const response = await client.send(
    new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: "pk = :pk",
      ExpressionAttributeValues: {
        ":pk": SHOW_ENTITY,
      },
      ProjectionExpression: "pk, sk, genres",
      ExclusiveStartKey: exclusiveStartKey,
    }),
  );

  for (const item of response.Items ?? []) {
    scanned += 1;

    const hasValidGenres = Array.isArray(item.genres);
    const currentGenres = hasValidGenres ? item.genres : [];
    const genres = normalizeGenres(currentGenres);

    if (hasValidGenres && arraysEqual(currentGenres, genres)) {
      continue;
    }

    changed += 1;
    console.log(`${applyChanges ? "Updating" : "Would update"} ${item.sk}:`);
    console.log(`  ${JSON.stringify(currentGenres)} -> ${JSON.stringify(genres)}`);

    if (applyChanges) {
      await updateGenres(item, genres);
      updated += 1;
    }
  }

  exclusiveStartKey = response.LastEvaluatedKey;
} while (exclusiveStartKey);

console.log("");
console.log(`Scanned: ${scanned}`);
console.log(`Changed: ${changed}`);
console.log(`Updated: ${updated}`);
console.log(applyChanges ? "Migration complete." : "Dry-run complete. Re-run with --apply to persist changes.");
