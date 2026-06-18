"use client";

import "@videojs/react/video/skin.css";
import "./video-player.css";

import { createPlayer } from "@videojs/react";
import { Video, VideoSkin, videoFeatures } from "@videojs/react/video";
import { Check, ChevronLeft, ExternalLink, X } from "lucide-react";
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";

import { submitPostWatchFeedback } from "@/lib/feedback/client";
import { WATCH_VIDEO_PAUSE_EVENT } from "@/lib/watch-events";

const OPINIONS = {
  negative: {
    emoji: "👎",
    label: "Didn't enjoy",
    prompt: "What didn't you like?",
    tone: "from-red-400 to-red-500",
    glow: "shadow-red-500/25",
  },
  meh: {
    emoji: "😐",
    label: "Meh",
    prompt: "What didn't you like?",
    tone: "from-yellow-400 to-yellow-500",
    glow: "shadow-yellow-500/25",
  },
  loved: {
    emoji: "👍",
    label: "Loved it",
    prompt: "What did you like best?",
    tone: "from-emerald-400 to-emerald-500",
    glow: "shadow-emerald-500/25",
  },
};

const DEFAULT_SHARE_MESSAGE = "Just saw this, amazing show!";
const SHARE_URL = "https://trueshort.com/";

async function exitFullscreenBeforeFeedback() {
  const fullscreenElement =
    document.fullscreenElement || document.webkitFullscreenElement;

  if (!fullscreenElement) {
    return;
  }

  try {
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  } catch {
    // If the browser refuses to exit fullscreen, still show feedback normally.
  }
}

function waitForNextFrame() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(resolve);
  });
}

const DeferredVideo = forwardRef(function DeferredVideo(props, ref) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    const frame = window.requestAnimationFrame(() => setReady(true));

    return () => window.cancelAnimationFrame(frame);
  }, [props.src]);

  return ready ? <Video ref={ref} {...props} /> : null;
});

function FeedbackOverlay({ onClose, onFeedbackSubmit, poster, title }) {
  const [step, setStep] = useState("rate");
  const [opinion, setOpinion] = useState(null);
  const [hoverOpinion, setHoverOpinion] = useState(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [shareMessage, setShareMessage] = useState(DEFAULT_SHARE_MESSAGE);
  const modalRef = useRef(null);

  const selectedOpinion = opinion ? OPINIONS[opinion] : null;
  const displayedOpinion = hoverOpinion || opinion;
  const shareHref = `https://twitter.com/intent/post?text=${encodeURIComponent(
    shareMessage,
  )}&url=${encodeURIComponent(SHARE_URL)}`;

  function chooseOpinion(nextOpinion) {
    setOpinion(nextOpinion);
    setStep("feedback");
  }

  function submitFeedback(event) {
    event.preventDefault();
    onFeedbackSubmit?.({
      opinion,
      text: feedbackText,
    });
    setStep(opinion === "loved" ? "share" : "thanks");
  }

  useEffect(() => {
    window.requestAnimationFrame(() => {
      modalRef.current?.focus({ preventScroll: true });
    });

    function handlePointerDown(event) {
      if (!modalRef.current?.contains(event.target)) {
        onClose();
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, step]);

  return (
    <div className="post-watch-overlay">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="post-watch-title"
        aria-describedby="post-watch-description"
        tabIndex={-1}
        className="post-watch-dialog"
        data-wide={step === "share"}
      >
        <button
          type="button"
          aria-label="Close feedback"
          onClick={onClose}
          className="post-watch-icon-button post-watch-close"
        >
          <X />
        </button>

        {step === "rate" ? (
          <div className="post-watch-state post-watch-rate">
            <div className="post-watch-header">
              <h2 id="post-watch-title" className="post-watch-title">
                What did you think?
              </h2>
              <p id="post-watch-description" className="post-watch-description">
                Your feedback helps us tune your recommendations.
              </p>
            </div>

            <div className="post-watch-opinions">
              {Object.entries(OPINIONS).map(([value, item]) => {
                const isActive = displayedOpinion === value;

                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => chooseOpinion(value)}
                    onMouseEnter={() => setHoverOpinion(value)}
                    onMouseLeave={() => setHoverOpinion(null)}
                    className="post-watch-opinion"
                    data-active={isActive}
                    aria-label={`Rate: ${item.label}`}
                  >
                    <span
                      className={`post-watch-opinion-emoji bg-gradient-to-br ${item.tone} ${item.glow}`}
                    >
                      <span>{item.emoji}</span>
                    </span>
                    <span className="post-watch-opinion-label">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {step === "feedback" && selectedOpinion ? (
          <form
            onSubmit={submitFeedback}
            className="post-watch-state post-watch-form"
          >
            <button
              type="button"
              aria-label="Change opinion"
              onClick={() => setStep("rate")}
              className="post-watch-icon-button post-watch-back"
            >
              <ChevronLeft />
            </button>

            <div className="post-watch-header">
              <div className="post-watch-selection">
                <span>{selectedOpinion.emoji}</span>
                {selectedOpinion.label}
              </div>
              <h2 id="post-watch-title" className="post-watch-title">
                {selectedOpinion.prompt}
              </h2>
              <p id="post-watch-description" className="post-watch-description">
                A quick note helps the creative team spot what to fix next.
              </p>
            </div>
            <textarea
              value={feedbackText}
              onChange={(event) => setFeedbackText(event.target.value)}
              className="post-watch-textarea"
              placeholder="This helps us improve..."
            />
            <button type="submit" className="post-watch-primary-action">
              Submit
            </button>
          </form>
        ) : null}

        {step === "share" ? (
          <div className="post-watch-state post-watch-share">
            <div className="post-watch-header">
              <h2 id="post-watch-title" className="post-watch-title">
                Spread the word!
              </h2>
              <p id="post-watch-description" className="post-watch-description">
                Let people know about this show!
              </p>
            </div>

            <div className="post-watch-share-layout">
              <div className="post-watch-share-preview">
                <div className="post-watch-poster">
                  {poster ? (
                    <img
                      src={poster}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover opacity-72"
                    />
                  ) : null}
                  <div className="post-watch-poster-shade" />
                  <div className="post-watch-poster-title">
                    <p>{title}</p>
                  </div>
                </div>
              </div>

              <div className="post-watch-share-compose">
                <div className="post-watch-share-composer-card">
                  <div className="post-watch-share-composer-header">
                    <span>Your post</span>
                    <span>{shareMessage.length}/280</span>
                  </div>
                  <textarea
                    id="post-watch-share-message"
                    aria-label="Your post"
                    maxLength={280}
                    value={shareMessage}
                    onChange={(event) => setShareMessage(event.target.value)}
                    className="post-watch-textarea post-watch-share-textarea"
                  />
                </div>

                <a
                  href={shareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="post-watch-primary-action"
                >
                  Post tweet on X
                  <ExternalLink />
                </a>
              </div>
            </div>
          </div>
        ) : null}

        {step === "thanks" ? (
          <div className="post-watch-state post-watch-thanks">
            <div className="post-watch-success-icon">
              <Check />
            </div>
            <h2 id="post-watch-title" className="post-watch-title">
              Thanks for the feedback.
            </h2>
            <p id="post-watch-description" className="post-watch-description">
              Logged. The next recommendation pass gets smarter from here.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="post-watch-secondary-action"
            >
              Close
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function VideoPlayer({
  autoPlay = false,
  poster,
  showSlug,
  src,
  title = "Trueshort",
}) {
  const [ended, setEnded] = useState(false);
  const videoRef = useRef(null);
  const playerKey = `${showSlug ?? "show"}:${src ?? "video"}`;
  const Player = useMemo(
    () =>
      createPlayer({
        displayName: "TrueshortPlayer",
        features: videoFeatures,
      }),
    [playerKey],
  );

  function closeFeedback() {
    setEnded(false);
  }

  async function handleVideoEnded() {
    await exitFullscreenBeforeFeedback();
    await waitForNextFrame();
    setEnded(true);
  }

  useEffect(() => {
    function pauseForOverlay(event) {
      if (!event.detail?.showSlug || event.detail.showSlug === showSlug) {
        videoRef.current?.pause();
      }
    }

    window.addEventListener(WATCH_VIDEO_PAUSE_EVENT, pauseForOverlay);

    return () => {
      window.removeEventListener(WATCH_VIDEO_PAUSE_EVENT, pauseForOverlay);
    };
  }, [showSlug]);

  return (
    <div className="trueshort-player relative aspect-video select-none overflow-hidden rounded-[18px] border border-white/10 bg-black">
      {/* @videojs/react destroys its internal store on unmount. Keep the provider
          tied to this exact media item so back/forward navigation never reuses a
          store that belonged to a previous watch page instance. */}
      <Player.Provider key={playerKey}>
        <VideoSkin className="trueshort-player-skin">
          <DeferredVideo
            key={src}
            ref={videoRef}
            autoPlay={autoPlay}
            muted={autoPlay}
            playsInline
            poster={poster}
            preload="metadata"
            src={src}
            onEnded={handleVideoEnded}
          />
        </VideoSkin>
      </Player.Provider>
      {ended ? (
        <FeedbackOverlay
          onClose={closeFeedback}
          onFeedbackSubmit={(feedback) =>
            submitPostWatchFeedback({
              showSlug,
              showTitle: title,
              opinion: feedback.opinion,
              feedbackText: feedback.text,
            })
          }
          poster={poster}
          title={title}
        />
      ) : null}
    </div>
  );
}
