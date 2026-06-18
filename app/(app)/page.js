import { Suspense } from "react";
import { connection } from "next/server";

import { HomeShell } from "@/components/trueshort/home-shell";
import { HomeSkeleton } from "@/components/trueshort/home-skeleton";
import { IntroSplash } from "@/components/trueshort/intro-splash";
import { hasCatalogTable } from "@/lib/catalog/config";
import { getCatalogPayload } from "@/lib/shows";

async function HomeExperience() {
  if (!hasCatalogTable()) {
    // Artifact builds can prerender the shell without AWS. The deployed runtime
    // still validates configuration when this suspended section is requested.
    await connection();
  }

  // The catalog is shared across users; auth and personalization are handled by
  // proxy/client APIs so this shell can participate in Cache Components.
  const payload = await getCatalogPayload();
  return <HomeShell {...payload} />;
}

export default function Home() {
  return (
    <>
      <IntroSplash />
      <main className="trueshort-home relative min-h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_18%_0%,rgba(221,190,124,0.14),transparent_31rem),radial-gradient(circle_at_88%_18%,rgba(133,153,174,0.1),transparent_32rem),linear-gradient(180deg,#151517_0%,#111114_46%,#0e0e11_100%)]" />
        <Suspense fallback={<HomeSkeleton />}>
          <HomeExperience />
        </Suspense>
      </main>
    </>
  );
}
