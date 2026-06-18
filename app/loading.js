import { HomeSkeleton } from "@/components/trueshort/home-skeleton";

export default function Loading() {
  return (
    <main className="trueshort-home relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_18%_0%,rgba(221,190,124,0.14),transparent_31rem),radial-gradient(circle_at_88%_18%,rgba(133,153,174,0.1),transparent_32rem),linear-gradient(180deg,#151517_0%,#111114_46%,#0e0e11_100%)]" />
      <HomeSkeleton />
    </main>
  );
}
