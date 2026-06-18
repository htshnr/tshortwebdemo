"use server";

import { revalidatePath, updateTag } from "next/cache";

import { isAwsAvailabilityError, logAwsServiceError } from "@/lib/aws-errors";
import { CATALOG_CACHE_TAG } from "@/lib/cache-tags";
import { updateShowInCatalog } from "@/lib/catalog/dynamodb";
import { requireSession } from "@/lib/auth/guards";
import { isAvailableCoverImage } from "@/lib/cover-images";
import { normalizeGenres, normalizeNewGenres } from "@/lib/genres";
import { getCmsDashboardData } from "@/lib/shows";
import { isAvailableTrailerVideo } from "@/lib/trailer-videos";

function cleanList(values) {
  return values
    .flatMap((value) => String(value).split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}

function clampNumber(value, min, max) {
  const number = Number(value);

  if (Number.isNaN(number)) {
    return min;
  }

  return Math.min(max, Math.max(min, number));
}

function optionalInteger(value, min, max) {
  const text = String(value ?? "").trim();

  if (!text) {
    return undefined;
  }

  return Math.round(clampNumber(text, min, max));
}

function getDashboardGenres(dashboard) {
  return Array.from(
    new Set(dashboard.shows.flatMap((show) => show.genres))
  ).filter((genre) => genre !== "For You");
}

export async function refreshCmsDashboard() {
  await requireSession("/cms");

  const dashboard = await getCmsDashboardData();

  return {
    dashboard,
    genres: getDashboardGenres(dashboard),
  };
}

export async function updateShow(previousState, formData) {
  await requireSession("/cms");

  const slug = String(formData.get("slug") ?? "");

  if (!slug) {
    return {
      ok: false,
      message: "Show not found.",
    };
  }

  const selectedGenres = cleanList(formData.getAll("genres"));
  const newGenres = cleanList([formData.get("newGenres") ?? ""]);
  // Editors can choose existing tags and add new tags in one submit.
  const normalizedSelectedGenres = normalizeGenres(selectedGenres);
  const genres = [
    ...normalizedSelectedGenres,
    ...normalizeNewGenres(newGenres, normalizedSelectedGenres),
  ];
  const title = String(formData.get("title") ?? "").trim();
  const coverImageUrl = String(formData.get("coverImageUrl") ?? "").trim();
  const trailerVideoUrl = String(formData.get("trailerVideoUrl") ?? "").trim();

  if (!title || !coverImageUrl || !trailerVideoUrl || genres.length === 0) {
    return {
      ok: false,
      message: "Title, image, trailer video, and at least one genre are required.",
    };
  }

  if (!(await isAvailableCoverImage(coverImageUrl))) {
    return {
      ok: false,
      message: "Choose one of the available local cover images.",
    };
  }

  if (!(await isAvailableTrailerVideo(trailerVideoUrl))) {
    return {
      ok: false,
      message: "Choose one of the available local trailer videos.",
    };
  }

  let savedShow;

  try {
    savedShow = await updateShowInCatalog(slug, {
      slug,
      sk: slug,
      title,
      genres,
      description: String(formData.get("description") ?? "").trim(),
      rating: clampNumber(formData.get("rating"), 0, 5),
      coverImageUrl,
      trailerVideoUrl,
      episodeCount: Math.round(clampNumber(formData.get("episodeCount"), 1, 40)),
      avgRuntimeMinutes: Math.round(
        clampNumber(formData.get("avgRuntimeMinutes"), 1, 60)
      ),
      productionStage: String(formData.get("productionStage") ?? "").trim(),
      distributionStatus: String(formData.get("distributionStatus") ?? "").trim(),
      readinessScore: Math.round(
        clampNumber(formData.get("readinessScore"), 0, 100)
      ),
      libraryRank: optionalInteger(formData.get("libraryRank"), 0, 10000),
      releaseWindow: String(formData.get("releaseWindow") ?? "").trim(),
      cmsOwner: String(formData.get("cmsOwner") ?? "").trim(),
      featured: formData.get("featured") === "on",
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  } catch (error) {
    if (error?.name === "ConditionalCheckFailedException") {
      return {
        ok: false,
        message: "Show not found.",
      };
    }

    if (isAwsAvailabilityError(error)) {
      logAwsServiceError("cms:update", error);
      return {
        ok: false,
        message: "AWS catalog is unavailable. Check the DynamoDB table, region, and runtime IAM role.",
      };
    }

    throw error;
  }

  revalidatePath("/");
  revalidatePath("/cms");
  revalidatePath(`/watch/${slug}`);
  // Revalidate the shared catalog cache so all rails and show pages see the edit.
  updateTag(CATALOG_CACHE_TAG);

  return {
    ok: true,
    message: `${savedShow.title} saved to DynamoDB.`,
  };
}
