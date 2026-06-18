import { describe, expect, it, vi } from "vitest";

import {
  getCatalogTableName,
  hasCatalogTable,
} from "@/lib/catalog/config";

describe("catalog configuration", () => {
  it("reports an absent or blank catalog table as unconfigured", () => {
    vi.stubEnv("TRUESHORT_CATALOG_TABLE", "");

    expect(hasCatalogTable()).toBe(false);
    expect(() => getCatalogTableName()).toThrow(
      "TRUESHORT_CATALOG_TABLE is required."
    );
  });

  it("returns a normalized configured table name", () => {
    vi.stubEnv("TRUESHORT_CATALOG_TABLE", "  trueshort-catalog  ");

    expect(hasCatalogTable()).toBe(true);
    expect(getCatalogTableName()).toBe("trueshort-catalog");
  });
});
