"use client";

import { useState } from "react";
import { PiCrownSimpleFill } from "react-icons/pi";

import { PremiumPaywall } from "./premium-paywall";
import { WATCH_VIDEO_PAUSE_EVENT } from "@/lib/watch-events";

const EPISODE_ONE_SYNOPSIS =
  "A runaway signal pulls the lead character into the first impossible choice, setting up the season's central mystery.";

export function EpisodeSelector({ posterShows = [], showSlug, showTitle }) {
  const [premiumEpisode, setPremiumEpisode] = useState(null);
  const episodes = Array.from({ length: 30 }, (_, index) => index + 1);

  function openPaywall(episode) {
    window.dispatchEvent(
      new CustomEvent(WATCH_VIDEO_PAUSE_EVENT, {
        detail: { showSlug },
      })
    );
    setPremiumEpisode(episode);
  }

  function closePaywall(reason) {
    setPremiumEpisode(null);
  }

  function handlePremiumActivated() {
    setPremiumEpisode(null);
    launchPremiumConfetti();
  }

  return (
    <section className="trueshort-episode-selector flex flex-col gap-5 border-t border-white/13 pt-6">
      <div>
        <h2 className="font-heading text-2xl font-semibold text-[#f6f1e8]">
          Episodes
        </h2>
      </div>

      <div className="trueshort-episode-panel rounded-[18px] border border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.075),rgba(255,255,255,0.035))] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_14px_36px_rgba(0,0,0,0.16)]">
        <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-10 lg:grid-cols-[repeat(15,minmax(0,1fr))]">
          {episodes.map((episode) => {
            const isActive = episode === 1;

            return (
              <div key={episode} className="group relative">
                <button
                  type="button"
                  aria-current={isActive ? "true" : undefined}
                  aria-describedby={isActive ? "episode-one-synopsis" : undefined}
                  aria-label={
                    isActive
                      ? "Episode 1, currently playing"
                      : `Episode ${episode}, premium episode`
                  }
                  onClick={() => {
                    if (!isActive) {
                      // Premium episodes are clickable so the paywall can explain the value proposition.
                      openPaywall(episode);
                    }
                  }}
                  className={
                    isActive
                      ? "relative h-12 w-full rounded-xl border border-white bg-white text-sm font-bold text-[#09090a] shadow-[0_10px_26px_rgba(255,255,255,0.10)] transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(255,255,255,0.14)] focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none"
                      : "relative h-12 w-full overflow-hidden rounded-xl border border-white/14 bg-[linear-gradient(180deg,rgba(255,255,255,0.075),rgba(255,255,255,0.035))] text-sm font-semibold text-[#d9d1c4] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)] transition-[transform,border-color,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-yellow-200/42 hover:bg-yellow-200/10 hover:text-white hover:shadow-[0_10px_26px_rgba(0,0,0,0.28)] focus-visible:ring-3 focus-visible:ring-yellow-200/20 focus-visible:outline-none"
                  }
                >
                  <span>{episode}</span>
                  {!isActive ? (
                    <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-yellow-200/12">
                      <PiCrownSimpleFill className="size-2.5 fill-yellow-200 text-yellow-200" />
                    </span>
                  ) : null}
                </button>

                {isActive ? (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-[calc(100%+0.65rem)] left-0 z-20 hidden w-72 rounded-xl border border-white/12 bg-[#151518] p-3 text-left text-sm leading-5 text-[#d8d0c5] opacity-0 shadow-[0_14px_38px_rgba(0,0,0,0.34)] transition-opacity duration-150 group-hover:block group-hover:opacity-100 group-focus-within:block group-focus-within:opacity-100 md:block md:opacity-0"
                  >
                    {EPISODE_ONE_SYNOPSIS}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <p
        id="episode-one-synopsis"
        className="rounded-xl border border-white/8 bg-white/[0.035] p-3 text-sm leading-6 text-[#b8b0a5] md:hidden"
      >
        {EPISODE_ONE_SYNOPSIS}
      </p>

      {premiumEpisode ? (
        <PremiumPaywall
          episode={premiumEpisode}
          onActivated={handlePremiumActivated}
          onClose={closePaywall}
          posterShows={posterShows}
          showSlug={showSlug}
          showTitle={showTitle}
        />
      ) : null}
    </section>
  );
}

async function launchPremiumConfetti() {
  if (typeof window === "undefined") {
    return;
  }

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    return;
  }

  const { default: confetti } = await import("@hiseb/confetti");
  const width = window.innerWidth;
  const ceilingOrigins = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92];

  ceilingOrigins.forEach((x, index) => {
    window.setTimeout(() => {
      confetti({
        count: 22,
        fade: false,
        position: {
          x: width * x,
          y: 0,
        },
        size: 0.72,
        velocity: 108,
      });
    }, index * 1);
  });
}
