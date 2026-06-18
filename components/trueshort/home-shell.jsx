"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useDeferredValue, useEffect, useState } from "react";
import { Play, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FEEDBACK_CHANGED_EVENT,
  getHydratedRecommendationContext,
  getRecommendationContext,
} from "@/lib/feedback/client";
import {
  warmWatchIntent,
  warmWatchVideo,
} from "@/lib/performance/watch-preload";
import { orderLibraryShows } from "@/lib/library-order";
import { getPersonalizedRecommendations } from "@/lib/recommendations";
import { cn } from "@/lib/utils";

import { HeaderActions } from "./header-actions";
import { ShowCard } from "./show-card";

function HeroVisual({ show, canPreview }) {
  const [shouldPlayPreview, setShouldPlayPreview] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);

  useEffect(() => {
    if (window.__trueshortIntroComplete) {
      setIntroComplete(true);
      return undefined;
    }

    const handleIntroComplete = () => {
      setIntroComplete(true);
    };

    window.addEventListener("trueshort:intro-complete", handleIntroComplete, {
      once: true,
    });

    return () => {
      window.removeEventListener(
        "trueshort:intro-complete",
        handleIntroComplete,
      );
    };
  }, []);

  useEffect(() => {
    setShouldPlayPreview(false);

    if (!canPreview || !introComplete) {
      return undefined;
    }

    const timeout = window.setTimeout(() => {
      setShouldPlayPreview(true);
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [canPreview, introComplete, show.slug]);

  return (
    <div className="absolute inset-0">
      <Image
        src={show.coverImageUrl}
        alt={`${show.title} hero art`}
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-[0.86] saturate-[1.05]"
      />

      {canPreview && shouldPlayPreview ? (
        <video
          key={show.slug}
          className="absolute inset-0 h-full w-full object-cover brightness-[1.06] saturate-[1.04]"
          autoPlay
          loop
          muted
          playsInline
          preload="none"
          poster={show.coverImageUrl}
          src={show.trailerVideoUrl}
        />
      ) : null}

      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(12,12,14,0.8)_0%,rgba(12,12,14,0.52)_37%,rgba(12,12,14,0.1)_70%,rgba(12,12,14,0.3)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(10,10,12,0.6),transparent_52%),radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_32%)]" />
    </div>
  );
}

function hasPersonalizationSignal(context) {
  return Object.keys(context.feedback ?? {}).length > 0;
}

export function HomeShell({
  forYouShows,
  shows,
  genres,
  featuredShow,
  defaultGenre,
}) {
  const [selectedGenre, setSelectedGenre] = useState(defaultGenre);
  const [canPreview, setCanPreview] = useState(false);
  const [canAutoplayHero, setCanAutoplayHero] = useState(false);
  const [personalizedShows, setPersonalizedShows] = useState(forYouShows);
  const [hasForYouSignal, setHasForYouSignal] = useState(false);
  const router = useRouter();
  const deferredGenre = useDeferredValue(selectedGenre);
  const isForYouMode = deferredGenre === defaultGenre;

  useEffect(() => {
    const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncCapability = () => {
      // Desktop gets hover trailers; touch/reduced-motion users get stable poster cards.
      setCanPreview(hoverQuery.matches && !motionQuery.matches);
      setCanAutoplayHero(!motionQuery.matches);
    };

    syncCapability();
    hoverQuery.addEventListener("change", syncCapability);
    motionQuery.addEventListener("change", syncCapability);

    return () => {
      hoverQuery.removeEventListener("change", syncCapability);
      motionQuery.removeEventListener("change", syncCapability);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let hydrationPromise = null;
    const showSlugs = shows.map((show) => show.slug);

    function applyContext(context) {
      setHasForYouSignal(hasPersonalizationSignal(context));
      setPersonalizedShows(
        getPersonalizedRecommendations(shows, context, {
          limit: 3,
        }),
      );
    }

    function refreshRecommendations() {
      const localContext = getRecommendationContext(showSlugs);
      applyContext(localContext);
    }

    async function hydrateRecommendations() {
      refreshRecommendations();

      if (!hydrationPromise) {
        hydrationPromise = getHydratedRecommendationContext(showSlugs, {
          signal: controller.signal,
        });
      }

      try {
        const context = await hydrationPromise;

        if (active) {
          applyContext(context);
        }
      } finally {
        hydrationPromise = null;
      }
    }

    function handleVisibilityChange() {
      if (!document.hidden) {
        hydrateRecommendations();
      }
    }

    hydrateRecommendations();

    window.addEventListener(FEEDBACK_CHANGED_EVENT, refreshRecommendations);
    window.addEventListener("focus", hydrateRecommendations);
    window.addEventListener("pageshow", hydrateRecommendations);
    window.addEventListener("storage", refreshRecommendations);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener(
        FEEDBACK_CHANGED_EVENT,
        refreshRecommendations,
      );
      window.removeEventListener("focus", hydrateRecommendations);
      window.removeEventListener("pageshow", hydrateRecommendations);
      window.removeEventListener("storage", refreshRecommendations);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [forYouShows.length, shows]);

  const filteredShows = isForYouMode
    ? shows
    : shows.filter(
        (show) =>
          Array.isArray(show.genres) && show.genres.includes(deferredGenre),
      );
  const activeFeatured = isForYouMode
    ? (filteredShows[0] ?? featuredShow ?? null)
    : null;
  const baseLibraryShows =
    isForYouMode && activeFeatured
      ? filteredShows.filter((show) => show.slug !== activeFeatured.slug)
      : filteredShows;
  const libraryShows = orderLibraryShows(baseLibraryShows);

  useEffect(() => {
    if (!isForYouMode || !activeFeatured) {
      return;
    }

    const schedule =
      window.requestIdleCallback ??
      ((callback) => window.setTimeout(callback, 500));
    const cancel =
      window.cancelIdleCallback ?? ((id) => window.clearTimeout(id));
    const id = schedule(() => {
      // Warm the media path without storing route RSC payloads across deploys.
      warmWatchVideo(activeFeatured.trailerVideoUrl);
    });

    return () => cancel(id);
  }, [activeFeatured, isForYouMode]);

  function warmShow(show, href = `/watch/${show.slug}`) {
    warmWatchIntent(router, href, show.trailerVideoUrl);
  }

  function openShow(event, show) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    event.preventDefault();
    warmShow(show);
    window.location.assign(`/watch/${show.slug}`);
  }

  if (shows.length === 0) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[900px] items-center px-4 py-16 sm:px-6 lg:px-10">
        <div className="w-full rounded-[18px] border border-white/10 bg-[#101012]/86 p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.34)]">
          <p className="font-heading text-3xl font-semibold text-[#f7f2e9]">
            No shows available yet.
          </p>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#aaa298]">
            The catalog is empty or temporarily unavailable. Add shows in
            content ops, then refresh the library.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="trueshort-home-shell mx-auto flex w-full flex-col gap-8 pb-16 pt-4 sm:pt-5">
      <header className="relative z-50 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-h-11 items-center justify-between px-1 sm:hidden">
          <Link
            href="/"
            aria-label="Trueshort home"
            className="trueshort-wordmark shrink-0 font-logo text-[1.35rem]"
          >
            TRUESHORT
          </Link>
          <HeaderActions />
        </div>

        <div className="trueshort-topbar min-w-0 flex-1">
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden shrink-0 sm:block">
              <Link
                href="/"
                aria-label="Trueshort home"
                className="trueshort-wordmark font-logo text-2xl"
              >
                TRUESHORT
              </Link>
            </div>

            <nav
              aria-label="Genres"
              className="no-scrollbar flex min-w-0 flex-1 justify-start gap-1 overflow-x-auto"
            >
              {genres.map((genre) => {
                const isActive = genre === selectedGenre;

                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      startTransition(() => {
                        setSelectedGenre(genre);
                      });
                    }}
                    className={cn(
                      "trueshort-genre-pill shrink-0 whitespace-nowrap",
                      isActive && "is-active",
                    )}
                  >
                    {genre}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="hidden sm:block">
          <HeaderActions />
        </div>
      </header>

      {isForYouMode ? (
        <section className="mx-auto w-full max-w-[1920px]">
          <div className="relative isolate overflow-hidden rounded-[26px] border border-white/20 bg-[#18181c] shadow-[0_28px_72px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.11)]">
            <HeroVisual show={activeFeatured} canPreview={canAutoplayHero} />
            <div className="pointer-events-none absolute inset-0 z-[1] rounded-[26px] ring-1 ring-inset ring-white/[0.035]" />

            <div className="relative z-10 grid min-h-[min(620px,72svh)] gap-6 p-5 sm:min-h-[560px] sm:p-7 lg:p-10 min-[1600px]:min-h-[min(760px,70svh)] min-[1600px]:p-14">
              <div className="flex max-w-3xl flex-col justify-end gap-5 self-end">
                <div className="flex flex-wrap items-center gap-2">
                  {activeFeatured.genres.slice(0, 5).map((genre, index) => (
                    <Badge
                      key={genre}
                      variant="outline"
                      className={cn(
                        "h-6 border-white/16 bg-black/38 px-2.5 text-[#f3ecdf] backdrop-blur-md",
                        index > 0 && "hidden sm:inline-flex",
                      )}
                    >
                      {genre}
                    </Badge>
                  ))}
                  <div className="flex h-6 items-center gap-1 rounded-md border border-white/16 bg-black/40 px-2.5 text-sm text-[#f6f1e8] backdrop-blur-md">
                    <Star className="size-4 fill-current text-white" />
                    {activeFeatured.rating.toFixed(2)} / 5
                  </div>
                </div>

                <div className="space-y-3">
                  <h1 className="trueshort-hero-title max-w-4xl text-balance font-heading text-[clamp(2.65rem,8vw,4.5rem)] font-semibold leading-[0.9] tracking-[-0.055em] text-[#fffaf2] drop-shadow-[0_8px_32px_rgba(0,0,0,0.48)]">
                    {activeFeatured.title}
                  </h1>
                  <p className="max-w-2xl text-pretty text-base leading-7 text-[#e3ddd3] drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)] sm:text-lg">
                    {activeFeatured.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    asChild
                    size="lg"
                    className="h-12 min-w-40 rounded-[14px] text-[0.95rem] font-bold shadow-[0_14px_32px_rgba(0,0,0,0.3)] hover:bg-[#eee7dc]"
                  >
                    <Link
                      href={`/watch/${activeFeatured.slug}`}
                      prefetch={false}
                      onMouseEnter={() => warmShow(activeFeatured)}
                      onFocus={() => warmShow(activeFeatured)}
                      onPointerDown={() => warmShow(activeFeatured)}
                      onTouchStart={() => warmShow(activeFeatured)}
                      onClick={(event) => openShow(event, activeFeatured)}
                    >
                      <Play data-icon="inline-start" className="fill-current" />
                      Watch now
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {isForYouMode ? (
        <section className="flex flex-col gap-5">
          <div className="border-b border-white/13 pb-3">
            <h2 className="font-heading text-2xl font-semibold text-[#f7f2e9]">
              For you
            </h2>
            <p className="mt-1 text-sm text-[#bbb3a8]">
              Personalized from your post-watch ratings and semantic show
              similarity.
            </p>
          </div>

          {hasForYouSignal ? (
            <div className="trueshort-card-grid">
              {personalizedShows.map((show) => (
                <ShowCard
                  key={show.slug}
                  show={show}
                  canPreview={canPreview}
                  recommendationReason={show.recommendationReason}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-[18px] border border-white/13 bg-[linear-gradient(180deg,rgba(255,255,255,0.085),rgba(255,255,255,0.045))] px-5 py-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_16px_42px_rgba(0,0,0,0.16)] sm:px-6">
              <p className="max-w-xl font-heading text-2xl font-semibold leading-tight text-[#f7f2e9]">
                Your picks are warming up.
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#c4bcb0]">
                Rate a show after watching and we'll turn that feedback into
                personalized recommendations here.
              </p>
            </div>
          )}
        </section>
      ) : null}

      <section id="library" className="flex flex-col gap-5">
        <div className="border-b border-white/13 pb-3">
          <div>
            <h2 className="font-heading text-2xl font-semibold text-[#f7f2e9]">
              Library
            </h2>
            <p className="mt-1 text-sm text-[#bbb3a8]">
              {deferredGenre === defaultGenre
                ? "All shows"
                : `${deferredGenre} collection`}
            </p>
          </div>
        </div>

        {libraryShows.length > 0 ? (
          <div className="trueshort-card-grid">
            {libraryShows.map((show) => (
              <ShowCard key={show.slug} show={show} canPreview={canPreview} />
            ))}
          </div>
        ) : (
          <div className="rounded-[16px] border border-white/13 bg-white/[0.055] px-5 py-8 text-sm text-[#d0c8bc]">
            {isForYouMode
              ? "Only featured title matches this rail right now."
              : "No shows match this genre yet."}
          </div>
        )}
      </section>
    </div>
  );
}
