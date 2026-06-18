import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="trueshort-watch min-h-screen bg-[linear-gradient(180deg,#080809_0%,#0d0d10_100%)]">
      <div className="trueshort-watch-shell mx-auto flex w-full flex-col gap-8 pb-14 pt-6">
        <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-5">
          <Skeleton className="h-9 w-32 rounded-xl bg-white/8" />
          <Skeleton className="h-6 w-28 rounded-lg bg-white/8" />
        </div>

        <div className="flex flex-col gap-7">
          <Skeleton className="h-6 w-60 rounded-lg bg-white/8" />
          <Skeleton className="h-16 w-full max-w-xl rounded-lg bg-white/8" />
          <Skeleton className="trueshort-player aspect-video rounded-[18px] bg-white/8" />
          <Skeleton className="h-72 rounded-[16px] bg-white/8" />
        </div>
      </div>
    </main>
  );
}
