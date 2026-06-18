import "server-only";

export function hasCatalogTable() {
  return Boolean(process.env.TRUESHORT_CATALOG_TABLE?.trim());
}

export function getCatalogTableName() {
  const value = process.env.TRUESHORT_CATALOG_TABLE?.trim();

  if (!value) {
    throw new Error("TRUESHORT_CATALOG_TABLE is required.");
  }

  return value;
}
