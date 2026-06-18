import { revalidatePath, revalidateTag } from "next/cache";
import {
  BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
  defineTool,
} from "@copilotkit/runtime/v2";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";

import { isAwsAvailabilityError, logAwsServiceError } from "@/lib/aws-errors";
import { CATALOG_CACHE_TAG } from "@/lib/cache-tags";
import {
  createShowInCatalog,
  deleteShowFromCatalog,
  getShowFromCatalog,
  listShowsFromCatalog,
  updateShowInCatalog,
} from "@/lib/catalog/dynamodb";
import { getSession } from "@/lib/auth/session";
import { isAvailableCoverImage } from "@/lib/cover-images";
import { normalizeGenres } from "@/lib/genres";
import { isAvailableTrailerVideo } from "@/lib/trailer-videos";

const OPENROUTER_MODEL = "nvidia/nemotron-3-nano-30b-a3b:free";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

function slugify(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function friendlyError(error) {
  const message = error instanceof Error ? error.message : String(error);

  if (/rate|quota|429/i.test(message)) {
    return "The AI provider is rate limited right now. Please try again after the daily OpenRouter quota resets.";
  }

  if (/api key|unauthorized|401|403/i.test(message)) {
    return "The AI assistant is not authorized. Check the server-side OpenRouter API key.";
  }

  return "The AI assistant is unavailable right now. Your CMS data is safe; please try again in a moment.";
}

function refreshCms(slug) {
  revalidatePath("/");
  revalidatePath("/cms");

  if (slug) {
    revalidatePath(`/watch/${slug}`);
  }

  revalidateTag(CATALOG_CACHE_TAG, { expire: 0 });
}

function compactShow(show) {
  return {
    slug: show.slug,
    title: show.title,
    distributionStatus: show.distributionStatus,
    productionStage: show.productionStage,
    readinessScore: show.readinessScore,
    rating: show.rating,
    genres: show.genres,
    featured: Boolean(show.featured),
    libraryRank: show.libraryRank,
    releaseWindow: show.releaseWindow,
    owner: show.cmsOwner,
    updatedAt: show.updatedAt,
  };
}

const trailerVideoPath = z
  .string()
  .regex(/^\/trailers\/[^/]+\.(mp4|webm|mov|m4v)$/i, "Use an available local trailer video path.");

const coverImagePath = z
  .string()
  .regex(/^\/covers\/[^/]+\.(jpg|jpeg|png|webp|gif)$/i, "Use an available local cover image path.");

async function validateCoverImagePath(value) {
  if (value && !(await isAvailableCoverImage(value))) {
    return {
      ok: false,
      error: "Choose one of the local cover images in public/covers.",
    };
  }

  return null;
}

async function validateTrailerVideoPath(value) {
  if (value && !(await isAvailableTrailerVideo(value))) {
    return {
      ok: false,
      error: "Choose one of the local trailer videos in public/trailers.",
    };
  }

  return null;
}

async function withCatalogErrors(operation, fallback) {
  try {
    return await operation();
  } catch (error) {
    if (isAwsAvailabilityError(error)) {
      logAwsServiceError("copilotkit:catalog", error);
      return {
        ok: false,
        error:
          "AWS catalog is unavailable. Check the DynamoDB table, region, and runtime IAM role.",
      };
    }

    if (error?.name === "ConditionalCheckFailedException") {
      return fallback ?? { ok: false, error: "The requested show was not found." };
    }

    throw error;
  }
}

const listShowsTool = defineTool({
  name: "listShows",
  description:
    "List the Trueshort catalog from DynamoDB with operational status, readiness, owner, and release window.",
  parameters: z.object({
    status: z
      .enum(["Any", "Live", "Scheduled", "Needs QA"])
      .default("Any")
      .describe("Optional distribution status filter."),
    limit: z.number().int().min(1).max(25).default(12),
  }),
  execute: async ({ status, limit }) =>
    withCatalogErrors(async () => {
      const shows = await listShowsFromCatalog();
      const filtered =
        status === "Any"
          ? shows
          : shows.filter((show) => show.distributionStatus === status);

      return {
        ok: true,
        count: filtered.length,
        shows: filtered.slice(0, limit).map(compactShow),
      };
    }),
});

const getShowTool = defineTool({
  name: "getShow",
  description:
    "Get complete CMS metadata for one show from the DynamoDB catalog source of truth. The slug must be kebab-case, for example Ember Line becomes ember-line.",
  parameters: z.object({
    slug: z
      .string()
      .min(1)
      .describe("Canonical kebab-case show slug, not the display title."),
  }),
  execute: async ({ slug }) =>
    withCatalogErrors(async () => {
      const showSlug = slugify(slug);
      const show = await getShowFromCatalog(showSlug);

      if (!show) {
        return { ok: false, error: `No show found for slug ${showSlug}.` };
      }

      return { ok: true, show };
    }),
});

const updateShowTool = defineTool({
  name: "updateShow",
  description:
    "Patch editable CMS fields for an existing show in DynamoDB. Only send fields the user explicitly wants changed. Convert display titles to canonical kebab-case slugs before calling, for example Ember Line becomes ember-line. For adding tags, prefer addGenresToShow so existing genres are preserved.",
  parameters: z.object({
    slug: z
      .string()
      .min(1)
      .describe("Canonical kebab-case show slug, not the display title."),
    title: z.string().min(1).optional(),
    description: z.string().min(1).optional(),
    genres: z.array(z.string().min(1)).optional(),
    rating: z.number().min(0).max(5).optional(),
    coverImageUrl: coverImagePath.optional(),
    trailerVideoUrl: trailerVideoPath.optional(),
    episodeCount: z.number().int().min(1).max(40).optional(),
    avgRuntimeMinutes: z.number().int().min(1).max(60).optional(),
    productionStage: z.string().min(1).optional(),
    distributionStatus: z.enum(["Live", "Scheduled", "Needs QA"]).optional(),
    readinessScore: z.number().int().min(0).max(100).optional(),
    releaseWindow: z.string().min(1).optional(),
    cmsOwner: z.string().min(1).optional(),
    featured: z.boolean().optional(),
    libraryRank: z.number().int().min(0).optional(),
  }),
  execute: async ({ slug, ...fields }) =>
    withCatalogErrors(async () => {
      const showSlug = slugify(slug);
      const values = Object.fromEntries(
        Object.entries(fields).filter(([, value]) => value !== undefined)
      );

      if (values.genres) {
        values.genres = normalizeGenres(values.genres);
      }

      if (Object.keys(values).length === 0) {
        return { ok: false, error: "No editable fields were provided." };
      }

      const trailerError = await validateTrailerVideoPath(values.trailerVideoUrl);
      if (trailerError) {
        return trailerError;
      }

      const coverError = await validateCoverImagePath(values.coverImageUrl);
      if (coverError) {
        return coverError;
      }

      const show = await updateShowInCatalog(showSlug, {
        ...values,
        updatedAt: today(),
      });

      refreshCms(showSlug);
      return { ok: true, message: `${show.title} was updated in DynamoDB.`, show };
    }),
});

const addGenresToShowTool = defineTool({
  name: "addGenresToShow",
  description:
    "Add one or more genre tags to an existing show without removing its current genres. Convert display titles to canonical kebab-case slugs before calling, for example Ember Line becomes ember-line.",
  parameters: z.object({
    slug: z
      .string()
      .min(1)
      .describe("Canonical kebab-case show slug, not the display title."),
    genres: z.array(z.string().min(1)).min(1),
  }),
  execute: async ({ slug, genres }) =>
    withCatalogErrors(async () => {
      const showSlug = slugify(slug);
      const currentShow = await getShowFromCatalog(showSlug);

      if (!currentShow) {
        return { ok: false, error: `No show found for slug ${showSlug}.` };
      }

      const mergedGenres = normalizeGenres([...currentShow.genres, ...genres]);
      const show = await updateShowInCatalog(showSlug, {
        genres: mergedGenres,
        updatedAt: today(),
      });

      refreshCms(showSlug);
      return {
        ok: true,
        message: `${show.title} genres updated in DynamoDB.`,
        show,
      };
    }),
});

const createShowTool = defineTool({
  name: "createShow",
  description:
    "Create a new show in the DynamoDB catalog. Use Needs QA and low readiness unless the user explicitly provides launch-ready values.",
  parameters: z.object({
    title: z.string().min(1),
    slug: z.string().min(1).optional(),
    description: z.string().min(1),
    genres: z.array(z.string().min(1)).min(1),
    coverImageUrl: coverImagePath,
    trailerVideoUrl: trailerVideoPath,
    rating: z.number().min(0).max(5).default(0),
    episodeCount: z.number().int().min(1).max(40).default(1),
    avgRuntimeMinutes: z.number().int().min(1).max(60).default(8),
    productionStage: z.string().min(1).default("Script polish"),
    distributionStatus: z.enum(["Live", "Scheduled", "Needs QA"]).default("Needs QA"),
    readinessScore: z.number().int().min(0).max(100).default(20),
    releaseWindow: z.string().min(1).default("TBD"),
    cmsOwner: z.string().min(1).default("Editorial"),
    featured: z.boolean().default(false),
    libraryRank: z.number().int().min(0).optional(),
  }),
  execute: async ({ slug, title, ...fields }) =>
    withCatalogErrors(
      async () => {
        const showSlug = slugify(slug || title);

        if (!showSlug) {
          return { ok: false, error: "A valid slug could not be generated." };
        }

        const trailerError = await validateTrailerVideoPath(fields.trailerVideoUrl);
        if (trailerError) {
          return trailerError;
        }

        const coverError = await validateCoverImagePath(fields.coverImageUrl);
        if (coverError) {
          return coverError;
        }

        const show = await createShowInCatalog({
          slug: showSlug,
          title,
          ...fields,
          genres: normalizeGenres(fields.genres),
          updatedAt: today(),
        });

        refreshCms(showSlug);
        return { ok: true, message: `${show.title} was created in DynamoDB.`, show };
      },
      { ok: false, error: "A show with that slug already exists." }
    ),
});

const deleteShowTool = defineTool({
  name: "deleteShow",
  description:
    "Delete one show from the DynamoDB catalog. Only use after the user clearly confirms deletion. Convert display titles to canonical kebab-case slugs before calling, for example Ember Line becomes ember-line.",
  parameters: z.object({
    slug: z
      .string()
      .min(1)
      .describe("Canonical kebab-case show slug, not the display title."),
    confirmed: z.boolean().describe("Must be true after explicit user confirmation."),
  }),
  execute: async ({ slug, confirmed }) =>
    withCatalogErrors(async () => {
      const showSlug = slugify(slug);

      if (!confirmed) {
        return {
          ok: false,
          error: "Deletion requires explicit confirmation from the user.",
        };
      }

      const deleted = await deleteShowFromCatalog(showSlug);
      refreshCms(showSlug);

      return {
        ok: true,
        message: `${deleted?.title ?? showSlug} was deleted from DynamoDB.`,
        deleted,
      };
    }),
});

const openrouter = createOpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: OPENROUTER_BASE_URL,
  name: "openrouter",
  headers: {
    "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    "X-Title": "Trueshort CMS",
  },
});

const runtimeInstance = new CopilotRuntime({
  agents: {
    default: new BuiltInAgent({
      model: openrouter(OPENROUTER_MODEL),
      maxSteps: 5,
      prompt:
        "You are the Trueshort CMS operations agent. Answer only from DynamoDB tool results or the current chat context. Never invent catalog facts, URLs, owners, or readiness values. Existing shows are addressed by slug in tools. When the user gives a display title, convert it to the canonical kebab-case slug before calling tools: trim it, lowercase it, replace non-alphanumeric runs with hyphens, and remove leading or trailing hyphens, so Ember Line becomes ember-line. Do not pass title case display names as slug values. If a slug lookup fails, list or inspect catalog results before concluding the show is missing. When the user asks to add tags or genres, use addGenresToShow so existing genres are preserved. For destructive changes, ask for explicit confirmation first. Keep responses concise, operational, and clear. After any successful createShow, updateShow, addGenresToShow, or deleteShow call, call refreshCmsData so the visible CMS reloads fresh DynamoDB data.",
      tools: [
        listShowsTool,
        getShowTool,
        updateShowTool,
        addGenresToShowTool,
        createShowTool,
        deleteShowTool,
      ],
    }),
  },
});

const copilotHandler = createCopilotRuntimeHandler({
  runtime: runtimeInstance,
  basePath: "/api/copilotkit",
});

async function handler(request) {
  const session = await getSession();

  if (!session) {
    return Response.json(
      { error: "Unauthorized", message: "Please sign in to use the CMS agent." },
      { status: 401 }
    );
  }

  if (!process.env.OPENROUTER_API_KEY) {
    return Response.json(
      {
        error: "Missing OpenRouter API key",
        message: "OPENROUTER_API_KEY is required on the server.",
      },
      { status: 503 }
    );
  }

  try {
    return await copilotHandler(request);
  } catch (error) {
    return Response.json(
      {
        error: "AI assistant unavailable",
        message: friendlyError(error),
      },
      { status: /rate|quota|429/i.test(String(error)) ? 429 : 503 }
    );
  }
}

export { handler as GET, handler as POST, handler as OPTIONS };
