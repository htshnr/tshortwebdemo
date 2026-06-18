import "server-only";

import { readdir } from "node:fs/promises";
import path from "node:path";

const COVER_DIR = "covers";
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

function titleFromFilename(filename) {
  return path
    .basename(filename, path.extname(filename))
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function getAvailableCoverImages() {
  const directory = path.join(process.cwd(), "public", COVER_DIR);
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error?.code === "ENOENT") {
      return [];
    }

    throw error;
  });

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((filename) => IMAGE_EXTENSIONS.has(path.extname(filename).toLowerCase()))
    .toSorted((left, right) => left.localeCompare(right))
    .map((filename) => ({
      filename,
      label: titleFromFilename(filename),
      path: `/${COVER_DIR}/${filename}`,
    }));
}

export async function isAvailableCoverImage(value) {
  const images = await getAvailableCoverImages();
  return images.some((image) => image.path === value);
}
