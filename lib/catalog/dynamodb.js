import "server-only";

import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

import { createDynamoDocumentClient } from "@/lib/aws/clients";
import { getCatalogTableName } from "@/lib/catalog/config";
import { normalizeGenres } from "@/lib/genres";
import { resolveTrailerAlias } from "@/lib/trailer-aliases.mjs";

const SHOW_ENTITY = "SHOW";
const STORAGE_FIELDS = new Set(["entityType", "pk", "sk"]);

const client = createDynamoDocumentClient();

function optionalNumber(value) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function stripKeys(item) {
  if (!item) {
    return null;
  }

  const { entityType, pk, sk, ...show } = item;
  return show;
}

function normalizeShow(show) {
  if (!show) {
    return null;
  }

  const libraryRank = optionalNumber(show.libraryRank);

  return {
    ...show,
    // DynamoDB may return numbers as strings depending on import path; normalize for UI math.
    // Canonicalize legacy tags on read while the migration catches up persisted rows.
    genres: normalizeGenres(Array.isArray(show.genres) ? show.genres : []),
    episodeCount: Number(show.episodeCount ?? 0),
    avgRuntimeMinutes: Number(show.avgRuntimeMinutes ?? 0),
    ...(libraryRank !== undefined ? { libraryRank } : {}),
    rating: Number(show.rating ?? 0),
    readinessScore: Number(show.readinessScore ?? 0),
    trailerVideoUrl: resolveTrailerAlias(show.trailerVideoUrl),
  };
}

export async function listShowsFromCatalog() {
  const shows = [];
  let ExclusiveStartKey;

  do {
    // Catalog items share pk=SHOW so listing does not require a full table scan.
    const response = await client.send(
      new QueryCommand({
        TableName: getCatalogTableName(),
        KeyConditionExpression: "pk = :pk",
        ExpressionAttributeValues: {
          ":pk": SHOW_ENTITY,
        },
        ExclusiveStartKey,
      })
    );

    shows.push(...(response.Items ?? []).map(stripKeys).filter(Boolean));
    ExclusiveStartKey = response.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return shows.map(normalizeShow).toSorted((left, right) => {
    if (left.featured && !right.featured) {
      return -1;
    }

    if (!left.featured && right.featured) {
      return 1;
    }

    return right.rating - left.rating;
  });
}

export async function getShowFromCatalog(slug) {
  const response = await client.send(
    new GetCommand({
      TableName: getCatalogTableName(),
      Key: {
        pk: SHOW_ENTITY,
        sk: slug,
      },
    })
  );

  return normalizeShow(stripKeys(response.Item));
}

export async function updateShowInCatalog(slug, values) {
  const normalizedValues = {
    ...values,
    ...(values.genres ? { genres: normalizeGenres(values.genres) } : {}),
  };
  const entries = Object.entries(normalizedValues).filter(
    ([key, value]) => value !== undefined && !STORAGE_FIELDS.has(key)
  );

  if (entries.length === 0) {
    throw new Error("updateShowInCatalog requires at least one editable field.");
  }

  const names = {};
  const expressionValues = {};
  const assignments = [];

  entries.forEach(([key, value], index) => {
    const nameKey = `#field${index}`;
    const valueKey = `:value${index}`;

    names[nameKey] = key;
    expressionValues[valueKey] = value;
    assignments.push(`${nameKey} = ${valueKey}`);
  });

  const response = await client.send(
    new UpdateCommand({
      TableName: getCatalogTableName(),
      Key: {
        pk: SHOW_ENTITY,
        sk: slug,
      },
      ConditionExpression: "attribute_exists(pk) AND attribute_exists(sk)",
      UpdateExpression: `SET ${assignments.join(", ")}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: expressionValues,
      ReturnValues: "ALL_NEW",
    })
  );

  return normalizeShow(stripKeys(response.Attributes));
}

export async function createShowInCatalog(values) {
  if (!values?.slug) {
    throw new Error("createShowInCatalog requires a slug.");
  }

  const item = {
    ...values,
    genres: normalizeGenres(values.genres ?? []),
    entityType: SHOW_ENTITY,
    pk: SHOW_ENTITY,
    sk: values.slug,
  };

  await client.send(
    new PutCommand({
      TableName: getCatalogTableName(),
      Item: item,
      ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)",
    })
  );

  return normalizeShow(stripKeys(item));
}

export async function deleteShowFromCatalog(slug) {
  const response = await client.send(
    new DeleteCommand({
      TableName: getCatalogTableName(),
      Key: {
        pk: SHOW_ENTITY,
        sk: slug,
      },
      ConditionExpression: "attribute_exists(pk) AND attribute_exists(sk)",
      ReturnValues: "ALL_OLD",
    })
  );

  return normalizeShow(stripKeys(response.Attributes));
}
