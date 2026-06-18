"use client";

import Image from "next/image";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { LoaderCircle, Pause, Play, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { warmWatchIntent } from "@/lib/performance/watch-preload";
import { cn } from "@/lib/utils";

const SHOW_CARD_TRAILER_PLAY_EVENT = "trueshort:show-card-trailer-play";

function isModifiedNavigation(event) {
  return (
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  );
}

function ShowCardLinkStatus() {
  const { pending } = useLinkStatus();

  if (!pending) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/54 backdrop-blur-[2px]">
      <div className="inline-flex items-center gap-2 rounded-full border border-white/18 bg-white/12 px-4 py-2 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(0,0,0,0.32)]">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Loading
      </div>
    </div>
  );
}

export function ShowCard({
  show,
  canPreview: canPreviewOverride,
  recommendationReason,
}) {
  const [engaged, setEngaged] = useState(false);
  const [detectedCanPreview, setDetectedCanPreview] = useState(false);
  const [trailerPlaying, setTrailerPlaying] = useState(false);
  const cardId = useId();
  const videoRef = useRef(null);
  const router = useRouter();
  const canPreview = canPreviewOverride ?? detectedCanPreview;
  const shouldPreview = canPreview && engaged;
  const shouldPlayTrailer = shouldPreview || trailerPlaying;
  const href = `/watch/${show.slug}`;

  useEffect(() => {
    if (canPreviewOverride !== undefined) {
      return;
    }

    const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncCapability = () => {
      // Trailer hover previews are only useful on precise pointers and when motion is allowed.
      setDetectedCanPreview(hoverQuery.matches && !motionQuery.matches);
    };

    syncCapability();
    hoverQuery.addEventListener("change", syncCapability);
    motionQuery.addEventListener("change", syncCapability);

    return () => {
      hoverQuery.removeEventListener("change", syncCapability);
      motionQuery.removeEventListener("change", syncCapability);
    };
  }, [canPreviewOverride]);

  const syncPreview = useEffectEvent(async () => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    if (!shouldPlayTrailer) {
      video.pause();
      if (canPreview && !engaged) {
        video.currentTime = 0;
      }
      return;
    }

    try {
      await video.play();
    } catch {
      // Autoplay policy failures should silently fall back to the poster image.
      video.pause();
    }
  });

  useEffect(() => {
    syncPreview();
  }, [canPreview, engaged, shouldPlayTrailer, show.slug, syncPreview]);

  useEffect(() => {
    if (!trailerPlaying) {
      return undefined;
    }

    function handleShowCardTrailerPlay(event) {
      if (event.detail?.cardId !== cardId) {
        setTrailerPlaying(false);
      }
    }

    window.addEventListener(SHOW_CARD_TRAILER_PLAY_EVENT, handleShowCardTrailerPlay);

    return () => {
      window.removeEventListener(SHOW_CARD_TRAILER_PLAY_EVENT, handleShowCardTrailerPlay);
    };
  }, [cardId, trailerPlaying]);

  function handleIntent() {
    // Warm route + video metadata before click so watch navigation feels instant.
    warmWatchIntent(router, href, show.trailerVideoUrl);
  }

  function handleClick(event) {
    if (isModifiedNavigation(event)) {
      return;
    }

    event.preventDefault();
    handleIntent();
    window.location.assign(href);
  }

  function toggleTrailerPlayback() {
    handleIntent();
    setTrailerPlaying((playing) => {
      if (playing) {
        return false;
      }

      window.dispatchEvent(
        new CustomEvent(SHOW_CARD_TRAILER_PLAY_EVENT, {
          detail: { cardId },
        })
      );
      return true;
    });
  }

  return (
    <article className="relative">
      <Link
        href={href}
        prefetch={false}
        className={cn(
          "trueshort-show-card group relative block aspect-[4/3] overflow-hidden rounded-[14px] border border-white/18 bg-[#121216] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_-1px_0_rgba(255,255,255,0.05),0_12px_30px_rgba(0,0,0,0.30)] transition-[transform,box-shadow,border-color] duration-200 ease-out sm:aspect-video",
          engaged &&
            "border-white/32 md:z-20 md:scale-[1.025] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-1px_0_rgba(255,255,255,0.07),0_20px_44px_rgba(0,0,0,0.42)]"
        )}
        onMouseEnter={() => {
          setEngaged(true);
          handleIntent();
        }}
        onMouseLeave={() => setEngaged(false)}
        onFocus={() => {
          setEngaged(true);
          handleIntent();
        }}
        onBlur={() => setEngaged(false)}
        onPointerDown={handleIntent}
        onTouchStart={handleIntent}
        onClick={handleClick}
      >
        <Image
          src={show.coverImageUrl}
          alt={`${show.title} cover`}
          fill
          sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, (max-width: 1599px) 33vw, (max-width: 2199px) 25vw, 20vw"
          className={cn(
            "object-cover transition-opacity duration-200",
            shouldPlayTrailer ? "opacity-0" : "opacity-100"
          )}
        />

        {shouldPlayTrailer ? (
          <video
            key={show.slug}
            ref={videoRef}
            className={cn(
              "absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
              shouldPlayTrailer ? "opacity-100" : "opacity-0"
            )}
            muted
            loop={canPreview}
            onEnded={() => setTrailerPlaying(false)}
            playsInline
            preload="none"
            poster={show.coverImageUrl}
            src={show.trailerVideoUrl}
          />
        ) : null}

        <div className="pointer-events-none absolute inset-0 rounded-[13px] ring-1 ring-inset ring-white/10" />
        <div className="trueshort-show-card-shade absolute inset-0 bg-gradient-to-t from-black/80 via-black/18 to-transparent" />
        <ShowCardLinkStatus />

        <div
          className={cn(
            "absolute inset-x-5 top-1/2 hidden -translate-y-1/2 text-center transition-opacity duration-200 md:block",
            shouldPreview ? "opacity-0" : "opacity-100"
          )}
        >
          <h3 className="text-balance font-heading text-3xl font-semibold leading-[0.98] text-[#fff9ef] drop-shadow-[0_2px_18px_rgba(0,0,0,0.75)] sm:text-4xl">
            {show.title}
          </h3>
        </div>

        <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-3">
          <Badge
            variant="outline"
            className="hidden border-white/15 bg-black/30 text-white md:inline-flex"
          >
            {show.genres[0]}
          </Badge>
          <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-black/35 px-2 py-1 text-xs font-medium text-white">
            <Star className="size-3.5 fill-current" />
            {show.rating.toFixed(2)}
          </div>
        </div>

        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-[linear-gradient(180deg,rgba(13,13,15,0)_0%,rgba(13,13,15,0.54)_28%,rgba(13,13,15,0.78)_100%)] px-4 pb-4 pt-12 sm:pt-16",
            "transition-[opacity,transform] duration-200 ease-out md:translate-y-4 md:opacity-0",
            engaged && "md:translate-y-0 md:opacity-100"
          )}
        >
          <div>
            <h3 className="font-heading text-lg font-semibold leading-tight text-[#f6f1e8]">
              {show.title}
            </h3>
            <p className="mt-0.5 text-[11px] leading-4 text-[#c9c1b5]">
              {show.genres.join(" • ")}
            </p>
          </div>

          <p className="overflow-hidden text-sm leading-[1.45] text-[#eee4d6] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] sm:[-webkit-line-clamp:3]">
            {show.description}
          </p>

          {recommendationReason ? (
            <p className="overflow-hidden border-t border-white/10 pt-2 text-[11px] leading-4 text-[#c9c1b5] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
              {recommendationReason}
            </p>
          ) : null}
        </div>
      </Link>

      <button
        type="button"
        className="absolute right-2 top-2 z-20 inline-flex size-11 items-center justify-center rounded-xl border border-white/12 bg-black/45 text-white transition-colors duration-150 hover:bg-black/58 focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none md:hidden"
        aria-label={trailerPlaying ? `Pause ${show.title} trailer` : `Play ${show.title} trailer`}
        aria-pressed={trailerPlaying}
        onClick={toggleTrailerPlayback}
      >
        {trailerPlaying ? (
          <Pause className="size-3.5 fill-current" aria-hidden="true" />
        ) : (
          <Play className="size-3.5 fill-current" aria-hidden="true" />
        )}
      </button>
    </article>
  );
}
