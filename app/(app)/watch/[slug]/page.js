import Link from "next/link";
import { Suspense } from "react";
import { Star } from "lucide-react";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BackLinkContent } from "@/components/trueshort/back-link-content";
import { EpisodeSelector } from "@/components/trueshort/episode-selector";
import { HeaderActions } from "@/components/trueshort/header-actions";
import { RecommendationInfo } from "@/components/trueshort/recommendation-info";
import { ShowCard } from "@/components/trueshort/show-card";
import { VideoPlayer } from "@/components/trueshort/video-player";
import {
  getRelatedShows,
  getShowBySlug,
} from "@/lib/shows";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const show = await getShowBySlug(slug);

  if (!show) {
    return {
      title: "Not found",
    };
  }

  return {
    title: `${show.title} | Trueshort`,
    description: show.description,
  };
}

function WatchPageShell({ children }) {
  return (
    <main className="trueshort-watch min-h-screen bg-[radial-gradient(circle_at_14%_0%,rgba(217,187,122,0.12),transparent_30rem),radial-gradient(circle_at_88%_20%,rgba(126,148,168,0.09),transparent_32rem),linear-gradient(180deg,#171719_0%,#121215_48%,#0f0f12_100%)]">
      <div className="trueshort-watch-shell mx-auto flex w-full flex-col gap-8 pb-14 pt-4 sm:pt-5">
        {children}
      </div>
    </main>
  );
}

function WatchPageFallback() {
  return (
    <WatchPageShell>
      <div className="trueshort-watchbar relative z-50 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
        <div className="h-9 w-32 rounded-xl bg-white/8" />
        <div className="h-6 w-28 justify-self-center rounded-lg bg-white/8" />
        <div className="justify-self-end">
          <HeaderActions />
        </div>
      </div>

      <section className="flex flex-col gap-7">
        <div className="trueshort-player aspect-video rounded-[18px] border border-white/10 bg-white/[0.055]" />
        <div className="flex max-w-4xl flex-col gap-4">
          <div className="h-7 w-52 rounded-lg bg-white/8" />
          <div className="h-12 w-full max-w-xl rounded-lg bg-white/8" />
        </div>
        <div className="h-72 rounded-[16px] bg-white/8" />
      </section>
    </WatchPageShell>
  );
}

async function WatchExperience({ params }) {
  const { slug } = await params;

  // Show metadata is catalog-scoped rather than user-scoped, so it can be
  // prerendered/cached while the player owns only local playback UI state.
  const [show, relatedShows] = await Promise.all([
    getShowBySlug(slug),
    getRelatedShows(slug),
  ]);

  if (!show) {
    notFound();
  }

  return (
    <WatchPageShell>
        <header className="trueshort-watchbar relative z-50 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
          <div className="justify-self-start">
            <Button asChild variant="outline" size="sm">
              <Link href="/">
                <BackLinkContent label="Back to library" />
              </Link>
            </Button>
          </div>

          <Link
            href="/"
            aria-label="Trueshort home"
            className="trueshort-wordmark justify-self-center font-logo text-[1.15rem] sm:text-2xl"
          >
            TRUESHORT
          </Link>

          <div className="justify-self-end">
            <HeaderActions />
          </div>
        </header>

        <section className="flex flex-col gap-7">
          <VideoPlayer
            key={`${show.slug}:${show.trailerVideoUrl}`}
            autoPlay
            poster={show.coverImageUrl}
            showSlug={show.slug}
            src={show.trailerVideoUrl}
            title={show.title}
          />

          <div className="flex max-w-4xl flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {show.genres.map((genre) => (
                <Badge
                  key={genre}
                  variant="outline"
                  className="border-white/18 bg-white/[0.075] text-[#f1ebe2]"
                >
                  {genre}
                </Badge>
              ))}
              <div className="flex items-center gap-1 rounded-md border border-white/16 bg-white/[0.075] px-2.5 py-1 text-sm text-[#f6f1e8]">
                <Star className="size-4 fill-current text-white" />
                {show.rating.toFixed(2)} / 5
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <h1 className="trueshort-watch-title font-heading text-[clamp(2.35rem,7vw,3.5rem)] font-semibold leading-[0.98] text-[#f7f2e9]">
                {show.title}
              </h1>
              <p className="max-w-3xl text-base leading-7 text-[#d8d1c6] sm:text-lg">
                {show.description}
              </p>
            </div>
          </div>

          <EpisodeSelector
            posterShows={[show, ...relatedShows].slice(0, 8)}
            showSlug={show.slug}
            showTitle={show.title}
          />

          <div className="flex flex-col gap-4 border-t border-white/13 pt-6">
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-2xl font-semibold text-[#f6f1e8]">
                More like this
              </h2>
              <RecommendationInfo />
            </div>

            <div className="trueshort-card-grid">
              {relatedShows.map((relatedShow) => (
                <ShowCard
                  key={relatedShow.slug}
                  show={relatedShow}
                />
              ))}
            </div>
          </div>
        </section>
    </WatchPageShell>
  );
}

export default function WatchPage({ params }) {
  return (
    <Suspense fallback={<WatchPageFallback />}>
      <WatchExperience params={params} />
    </Suspense>
  );
}
