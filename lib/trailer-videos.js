import "server-only";

import { readdir } from "node:fs/promises";
import path from "node:path";

import { TRAILER_ALIASES } from "@/lib/trailer-aliases.mjs";

const TRAILER_DIR = "trailers";
const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov", ".m4v"]);

function titleFromFilename(filename) {
  return path
    .basename(filename, path.extname(filename))
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function getAvailableTrailerVideos() {
  const directory = path.join(process.cwd(), "public", TRAILER_DIR);
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error?.code === "ENOENT") {
      return [];
    }

    throw error;
  });

  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((filename) => VIDEO_EXTENSIONS.has(path.extname(filename).toLowerCase()))
    .map((filename) => ({
      filename,
      label: titleFromFilename(filename),
      path: `/${TRAILER_DIR}/${filename}`,
    }));

  const aliases = Object.keys(TRAILER_ALIASES).map((aliasPath) => {
    const filename = path.basename(aliasPath);

    return {
      filename,
      label: titleFromFilename(filename),
      path: aliasPath,
    };
  });

  return [...files, ...aliases].toSorted((left, right) =>
    left.filename.localeCompare(right.filename)
  );
}

export async function isAvailableTrailerVideo(value) {
  const videos = await getAvailableTrailerVideos();
  return videos.some((video) => video.path === value);
}
