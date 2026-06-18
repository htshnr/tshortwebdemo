"use client";

import { useEffect, useState } from "react";

import { ShaderAnimation } from "@/components/ui/shader-lines";
import { cn } from "@/lib/utils";

const INTRO_HOLD_MS = 2850;
const INTRO_EXIT_MS = 620;
const REDUCED_MOTION_HOLD_MS = 950;
const REDUCED_MOTION_EXIT_MS = 180;

function isBackForwardNavigation() {
  return performance
    .getEntriesByType?.("navigation")
    ?.some((entry) => entry.type === "back_forward");
}

export function IntroSplash() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    function completeIntro() {
      window.__trueshortIntroComplete = true;
      window.dispatchEvent(new Event("trueshort:intro-complete"));
      setVisible(false);
    }

    if (window.__trueshortIntroComplete) {
      setVisible(false);
      return undefined;
    }

    function skipRestoredIntro(event) {
      if (event?.persisted || isBackForwardNavigation()) {
        completeIntro();
      }
    }

    if (isBackForwardNavigation()) {
      completeIntro();
      return undefined;
    }

    setVisible(true);
    setLeaving(false);
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const holdMs = reduceMotion ? REDUCED_MOTION_HOLD_MS : INTRO_HOLD_MS;
    const exitMs = reduceMotion ? REDUCED_MOTION_EXIT_MS : INTRO_EXIT_MS;
    window.addEventListener("pageshow", skipRestoredIntro);
    const exitTimer = window.setTimeout(() => setLeaving(true), holdMs);
    const removeTimer = window.setTimeout(completeIntro, holdMs + exitMs);

    return () => {
      window.removeEventListener("pageshow", skipRestoredIntro);
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      data-state={leaving ? "leaving" : "entering"}
      className={cn(
        "fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-black",
        "trueshort-intro"
      )}
    >
      <ShaderAnimation />
      <span className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-center font-logo text-[clamp(1.15rem,3.8vw,2.85rem)] font-bold leading-none tracking-[0.22em] whitespace-pre-wrap text-white trueshort-intro-logo">
        TRUESHORT
      </span>
    </div>
  );
}
