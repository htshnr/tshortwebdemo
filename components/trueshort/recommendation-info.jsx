"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export function RecommendationInfo() {
  const [open, setOpen] = useState(false);
  const [canHover, setCanHover] = useState(false);
  const tooltipId = useId();
  const rootRef = useRef(null);

  useEffect(() => {
    const hoverQuery = window.matchMedia?.("(hover: hover) and (pointer: fine)");

    if (!hoverQuery) {
      return undefined;
    }

    const syncHoverCapability = () => {
      setCanHover(hoverQuery.matches);
      setOpen(false);
    };

    syncHoverCapability();
    hoverQuery.addEventListener("change", syncHoverCapability);

    return () => {
      hoverQuery.removeEventListener("change", syncHoverCapability);
    };
  }, []);

  function usesHoverInteraction(event) {
    if (event?.pointerType) {
      return event.pointerType === "mouse" || event.pointerType === "pen";
    }

    return window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches ?? false;
  }

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!canHover) {
    return null;
  }

  return (
    <span
      ref={rootRef}
      className="relative inline-flex"
      onPointerEnter={(event) => {
        if (usesHoverInteraction(event)) {
          setOpen(true);
        }
      }}
      onPointerLeave={(event) => {
        if (usesHoverInteraction(event)) {
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        aria-label="How recommendations are selected"
        aria-describedby={tooltipId}
        aria-expanded={open}
        onClick={(event) => {
          if (!usesHoverInteraction(event.nativeEvent)) {
            setOpen((current) => !current);
          }
        }}
        className="inline-grid size-11 place-items-center rounded-lg text-[#aaa49b] transition-colors hover:bg-white/6 hover:text-white focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:outline-none"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        data-open={open}
        className="pointer-events-none absolute bottom-[calc(100%+0.55rem)] right-0 z-30 w-[min(16rem,calc(100vw-2rem))] rounded-xl border border-white/14 bg-[#242428]/96 px-3 py-2.5 text-center text-xs leading-5 text-[#ded8cf] opacity-0 shadow-[0_16px_38px_rgba(0,0,0,0.34)] backdrop-blur-xl transition-opacity data-[open=true]:opacity-100 sm:left-1/2 sm:right-auto sm:-translate-x-1/2"
      >
        Based on semantic similarity between show descriptions, genres, and themes.
      </span>
    </span>
  );
}
