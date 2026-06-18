"use client";

import "./premium-paywall.css";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Clapperboard,
  Download,
  Infinity,
  LoaderCircle,
  X,
} from "lucide-react";

const PREMIUM_FEATURES = [
  {
    icon: Infinity,
    text: "Every episode across every Trueshort season",
  },
  {
    icon: Clapperboard,
    text: "Continue immediately with no weekly wait",
  },
  {
    icon: Download,
    text: "Download premium episodes for offline viewing",
  },
];

const PLANS = [
  {
    id: "trial",
    name: "Monthly",
    price: "$9.99",
    cadence: "/ month",
    detail: "3 days free, then billed monthly",
    badge: "Best value",
  },
  {
    id: "weekly_best",
    name: "Weekly",
    price: "$6.99",
    cadence: "/ week",
    detail: "Flexible weekly access",
  },
];

function visiblePostersKey(items, page) {
  if (!items.length) {
    return "empty";
  }

  return [0, 1]
    .map(
      (index) => items[(page + index) % items.length]?.slug ?? `empty-${index}`,
    )
    .join("-");
}

function PosterRail({ posters }) {
  const [page, setPage] = useState(0);
  const items = posters.length ? posters : [];
  const pairKey = visiblePostersKey(items, page);
  const visiblePosters = Array.from({ length: 2 }, (_, index) => {
    if (!items.length) {
      return null;
    }

    return items[(page + index) % items.length];
  });

  useEffect(() => {
    if (items.length <= 2) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      setPage((current) => (current + 2) % items.length);
    }, 2800);

    return () => window.clearInterval(interval);
  }, [items.length]);

  return (
    <div className="premium-paywall-posters">
      <div className="premium-paywall-poster-grid">
        {visiblePosters.map((show, index) => (
          <div
            key={`${pairKey}-${show?.slug ?? `empty-${index}`}`}
            className="premium-paywall-poster paywall-poster-slot"
          >
            {show?.coverImageUrl ? (
              <img src={show.coverImageUrl} alt="" />
            ) : null}
            <div className="premium-paywall-poster-shade" />
            <div className="premium-paywall-poster-title">
              <p title={show?.title ?? "Trueshort"}>
                {show?.title ?? "Trueshort"}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PremiumPaywall({
  episode,
  onActivated,
  onClose,
  posterShows,
  showSlug,
  showTitle,
}) {
  const [selectedPlan, setSelectedPlan] = useState("trial");
  const [accessError, setAccessError] = useState("");
  const [isActivating, setIsActivating] = useState(false);
  const modalRef = useRef(null);
  const selectedPlanDetails = PLANS.find((plan) => plan.id === selectedPlan);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;

    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => {
      modalRef.current?.focus({ preventScroll: true });
    });

    function handlePointerDown(event) {
      if (!isActivating && !modalRef.current?.contains(event.target)) {
        onClose("outside");
      }
    }

    function handleKeyDown(event) {
      if (isActivating) {
        return;
      }

      if (event.key === "Escape") {
        onClose("escape");
      }

      if (event.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (document.activeElement === modalRef.current) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [isActivating, onClose]);

  async function activatePremium() {
    if (isActivating) {
      return;
    }

    setAccessError("");
    setIsActivating(true);

    try {
      const response = await fetch("/api/me/premium-access", {
        body: JSON.stringify({
          episode,
          plan: selectedPlan,
          showSlug,
          showTitle,
        }),
        headers: {
          "content-type": "application/json",
        },
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? "Unable to unlock premium access.");
      }

      onActivated();
    } catch (error) {
      setAccessError(error.message ?? "Unable to unlock premium access.");
      setIsActivating(false);
    }
  }

  return createPortal(
    <div className="premium-paywall-overlay">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="premium-paywall-title"
        aria-describedby="premium-paywall-description"
        tabIndex={-1}
        className="premium-paywall-dialog"
      >
        <button
          type="button"
          aria-label="Close premium modal"
          disabled={isActivating}
          onClick={() => onClose("button")}
          className="premium-paywall-close"
        >
          <X />
        </button>

        <PosterRail posters={posterShows} />

        <div className="premium-paywall-content">
          <div className="premium-paywall-intro">
            <h2 id="premium-paywall-title" className="premium-paywall-title">
              Binge to your heart&apos;s content
            </h2>
            <p
              id="premium-paywall-description"
              className="premium-paywall-description"
            >
              Episode {episode} is ready to stream. Unlock the rest of this
              season and the complete Trueshort shows catalog right now.
            </p>

            <div className="premium-paywall-features">
              {PREMIUM_FEATURES.map((feature) => {
                const Icon = feature.icon;

                return (
                  <div key={feature.text} className="premium-paywall-feature">
                    <span aria-hidden="true">
                      <Icon />
                    </span>
                    <p>{feature.text}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="premium-paywall-purchase">
            <div>
              <p className="premium-paywall-section-label">
                Choose your access
              </p>
              <div
                className="premium-paywall-plans"
                role="radiogroup"
                aria-label="Premium plans"
              >
                {PLANS.map((plan) => {
                  const selected = selectedPlan === plan.id;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isActivating}
                      onClick={() => setSelectedPlan(plan.id)}
                      className="premium-paywall-plan"
                      data-selected={selected}
                    >
                      <span
                        className="premium-paywall-plan-radio"
                        aria-hidden="true"
                      >
                        {selected ? <Check /> : null}
                      </span>
                      <span className="premium-paywall-plan-copy">
                        <span className="premium-paywall-plan-heading">
                          <span>{plan.name}</span>
                          {plan.badge ? (
                            <span className="premium-paywall-plan-badge">
                              {plan.badge}
                            </span>
                          ) : null}
                        </span>
                        <span className="premium-paywall-plan-detail">
                          {plan.detail}
                        </span>
                      </span>
                      <span className="premium-paywall-plan-price">
                        <strong>{plan.price}</strong>
                        <span>{plan.cadence}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="premium-paywall-actions">
              <button
                type="button"
                aria-busy={isActivating}
                disabled={isActivating}
                onClick={activatePremium}
                className="premium-paywall-primary"
              >
                {isActivating ? (
                  <LoaderCircle className="animate-spin" />
                ) : null}
                {isActivating
                  ? "Unlocking"
                  : selectedPlan === "trial"
                    ? "Start 3-day free trial"
                    : "Unlock weekly access"}
              </button>

              {accessError ? (
                <p role="alert" className="premium-paywall-error">
                  {accessError}
                </p>
              ) : null}

              <p className="premium-paywall-billing-note">
                {selectedPlanDetails.detail}. Start watching immediately on this
                account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
