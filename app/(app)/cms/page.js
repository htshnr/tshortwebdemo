import { connection } from "next/server";

import { CmsConsole } from "@/components/trueshort/cms-console";
import { requireSession } from "@/lib/auth/guards";
import { getAvailableCoverImages } from "@/lib/cover-images";
import { getCmsDashboardData } from "@/lib/shows";
import { getAvailableTrailerVideos } from "@/lib/trailer-videos";

export const metadata = {
  title: "CMS Console | Trueshort",
  description: "Editable content operations console for Trueshort shows.",
};

export default async function CmsPage() {
  await connection();
  await requireSession();

  const [dashboard, coverImages, trailerVideos] = await Promise.all([
    getCmsDashboardData(),
    getAvailableCoverImages(),
    getAvailableTrailerVideos(),
  ]);
  const genres = Array.from(
    new Set(dashboard.shows.flatMap((show) => show.genres))
  ).filter((genre) => genre !== "For You");

  return (
    <CmsConsole
      dashboard={dashboard}
      genres={genres}
      coverImages={coverImages}
      trailerVideos={trailerVideos}
    />
  );
}
