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
    DeleteCommand: Command,
    GetCommand: Command,
    PutCommand: Command,
    QueryCommand: Command,
    UpdateCommand: Command,
  };
});

async function importCatalog() {
  vi.resetModules();
  vi.stubEnv("TRUESHORT_CATALOG_TABLE", "catalog");
  dynamo.send.mockReset();
  return import("@/lib/catalog/dynamodb");
}

describe("DynamoDB catalog data access", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "us-east-1");
  });

  it("lists shows from the catalog, strips storage keys, normalizes numbers, and puts featured first", async () => {
    const { listShowsFromCatalog } = await importCatalog();
    dynamo.send.mockResolvedValueOnce({
      Items: [
        {
          pk: "SHOW",
          sk: "iron-veil",
          entityType: "SHOW",
          slug: "iron-veil",
          title: "Iron Veil",
          genres: ["sci-fi", "SCI-FI", "dark comedy"],
          libraryRank: "2",
          rating: "4.4",
          readinessScore: "80",
          distributionStatus: "Live",
        },
        {
          pk: "SHOW",
          sk: "heirs-of-war",
          entityType: "SHOW",
          slug: "heirs-of-war",
          title: "Heirs of War",
          genres: ["Fantasy"],
          featured: true,
          rating: "4.1",
          readinessScore: "95",
          distributionStatus: "Live",
        },
        {
          pk: "SHOW",
          sk: "untagged",
          entityType: "SHOW",
          slug: "untagged",
          title: "Untagged",
          rating: "3.8",
        },
      ],
    });

    const shows = await listShowsFromCatalog();

    expect(dynamo.send).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          KeyConditionExpression: "pk = :pk",
          TableName: "catalog",
        }),
      })
    );
    expect(shows[0]).toMatchObject({
      slug: "heirs-of-war",
      rating: 4.1,
      readinessScore: 95,
    });
    expect(shows.find((show) => show.slug === "untagged")?.genres).toEqual([]);
    expect(shows.find((show) => show.slug === "iron-veil")?.genres).toEqual([
      "Sci-Fi",
      "Dark Comedy",
    ]);
    expect(shows.find((show) => show.slug === "iron-veil")?.libraryRank).toBe(2);
    expect(shows[0]).not.toHaveProperty("pk");
    expect(shows[0]).not.toHaveProperty("sk");
  });

  it("builds a conditional update expression for CMS edits", async () => {
    const { updateShowInCatalog } = await importCatalog();
    dynamo.send.mockResolvedValueOnce({
      Attributes: {
        pk: "SHOW",
        sk: "iron-veil",
        slug: "iron-veil",
        title: "Iron Veil",
        genres: ["Sci-Fi"],
        rating: 4.7,
      },
    });

    const show = await updateShowInCatalog("iron-veil", {
      description: "Updated",
      genres: [" sci-fi ", "Sci-fi", "mystery"],
      rating: 4.7,
      title: "Iron Veil",
      trailerVideoUrl: undefined,
    });

    expect(show).toMatchObject({
      rating: 4.7,
      slug: "iron-veil",
      title: "Iron Veil",
    });
    expect(dynamo.send.mock.calls[0][0].input).toMatchObject({
      ConditionExpression: "attribute_exists(pk) AND attribute_exists(sk)",
      Key: {
        pk: "SHOW",
        sk: "iron-veil",
      },
      TableName: "catalog",
    });
    expect(Object.values(dynamo.send.mock.calls[0][0].input.ExpressionAttributeValues)).not.toContain(undefined);
    expect(
      Object.values(dynamo.send.mock.calls[0][0].input.ExpressionAttributeValues)
    ).toContainEqual(["Sci-Fi", "Mystery"]);
  });

  it("does not try to update DynamoDB storage key attributes", async () => {
    const { updateShowInCatalog } = await importCatalog();
    dynamo.send.mockResolvedValueOnce({
      Attributes: {
        pk: "SHOW",
        sk: "iron-veil",
        slug: "iron-veil",
        title: "Iron Veil",
      },
    });

    await updateShowInCatalog("iron-veil", {
      entityType: "SHOW",
      pk: "SHOW",
      sk: "iron-veil",
      title: "Iron Veil",
    });

    const input = dynamo.send.mock.calls[0][0].input;

    expect(input.ExpressionAttributeNames).toEqual({
      "#field0": "title",
    });
    expect(input.UpdateExpression).toBe("SET #field0 = :value0");
  });

  it("rejects updates with no editable fields before calling DynamoDB", async () => {
    const { updateShowInCatalog } = await importCatalog();

    await expect(
      updateShowInCatalog("iron-veil", {
        pk: "SHOW",
        sk: "iron-veil",
      })
    ).rejects.toThrow("updateShowInCatalog requires at least one editable field.");

    expect(dynamo.send).not.toHaveBeenCalled();
  });

  it("creates shows with catalog storage keys and conditional protection", async () => {
    const { createShowInCatalog } = await importCatalog();
    dynamo.send.mockResolvedValueOnce({});

    const show = await createShowInCatalog({
      slug: "new-signal",
      title: "New Signal",
      genres: [" drama ", "Drama", "thriller"],
      rating: 0,
    });

    expect(show).toMatchObject({
      slug: "new-signal",
      title: "New Signal",
      genres: ["Drama", "Thriller"],
    });
    expect(show).not.toHaveProperty("pk");
    expect(dynamo.send.mock.calls[0][0].input).toMatchObject({
      ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)",
      Item: expect.objectContaining({
        entityType: "SHOW",
        genres: ["Drama", "Thriller"],
        pk: "SHOW",
        sk: "new-signal",
      }),
      TableName: "catalog",
    });
  });

  it("deletes shows conditionally and returns the removed record", async () => {
    const { deleteShowFromCatalog } = await importCatalog();
    dynamo.send.mockResolvedValueOnce({
      Attributes: {
        pk: "SHOW",
        sk: "old-signal",
        slug: "old-signal",
        title: "Old Signal",
        genres: ["Drama"],
      },
    });

    const deleted = await deleteShowFromCatalog("old-signal");

    expect(deleted).toMatchObject({
      slug: "old-signal",
      title: "Old Signal",
    });
    expect(dynamo.send.mock.calls[0][0].input).toMatchObject({
      ConditionExpression: "attribute_exists(pk) AND attribute_exists(sk)",
      Key: {
        pk: "SHOW",
        sk: "old-signal",
      },
      ReturnValues: "ALL_OLD",
      TableName: "catalog",
    });
  });
});
