import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";

import { CATALOG_CACHE_SECONDS, CATALOG_CACHE_TAG } from "@/lib/cache-tags";
import { listShowsFromCatalog } from "@/lib/catalog/dynamodb";
import {
  getPersonalizedRecommendations,
  getSemanticallySimilarShows,
} from "@/lib/recommendations";

const DEFAULT_GENRE = "For You";

// DynamoDB is the source of truth, but the public catalog is read-heavy.
// Cache it across requests and let CMS writes invalidate the tag immediately.
const readShowsFromDataSource = unstable_cache(
  async () => listShowsFromCatalog(),
  ["trueshort-catalog"],
  {
    revalidate: CATALOG_CACHE_SECONDS,
    tags: [CATALOG_CACHE_TAG],
  }
);

const readShows = cache(async function readShows() {
  return readShowsFromDataSource();
});

export async function getShows() {
  return readShows();
}

export const getGenres = cache(async function getGenres() {
  const shows = await readShows();
  const genres = new Set();

  for (const show of shows) {
    for (const genre of show.genres) {
      genres.add(genre);
    }
  }

  return [DEFAULT_GENRE, ...Array.from(genres)];
});

export async function getFeaturedShow() {
  const shows = await getShows();
  return shows.find((show) => show.featured) ?? shows[0];
}

export async function getCatalogPayload() {
  const [shows, genres, featuredShow, forYouShows] = await Promise.all([
    getShows(),
    getGenres(),
    getFeaturedShow(),
    getPersonalizedShows(),
  ]);

  return {
    shows,
    genres,
    featuredShow,
    defaultGenre: DEFAULT_GENRE,
    forYouShows,
  };
}

export const getShowBySlug = cache(async function getShowBySlug(slug) {
  const shows = await readShows();
  return shows.find((show) => show.slug === slug) ?? null;
});

export async function getRelatedShows(slug) {
  const shows = await readShows();
  return getSemanticallySimilarShows(shows, slug, { limit: 6 });
}

export async function getPersonalizedShows() {
  const shows = await readShows();

  return getPersonalizedRecommendations(shows, {}, { limit: 3 });
}

function createCmsDashboardData(shows) {
  const statusCounts = shows.reduce((counts, show) => {
    counts[show.distributionStatus] = (counts[show.distributionStatus] ?? 0) + 1;
    return counts;
  }, {});
  const pipelineCounts = shows.reduce((counts, show) => {
    counts[show.productionStage] = (counts[show.productionStage] ?? 0) + 1;
    return counts;
  }, {});
  const averageReadiness =
    shows.length > 0
      ? shows.reduce((sum, show) => sum + show.readinessScore, 0) / shows.length
      : 0;
  const needsAttention = shows
    .filter(
      (show) =>
        show.distributionStatus !== "Live" || show.readinessScore < 82
    )
    .toSorted((left, right) => left.readinessScore - right.readinessScore);
  return {
    averageReadiness,
    needsAttention,
    pipelineCounts,
    shows,
    statusCounts,
  };
}

export async function getCmsDashboardData() {
  return createCmsDashboardData(await listShowsFromCatalog());
}
