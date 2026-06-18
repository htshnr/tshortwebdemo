import { Skeleton } from "@/components/ui/skeleton";

export function HomeSkeleton() {
  return (
    <div className="trueshort-home-shell mx-auto flex w-full flex-col gap-8 pb-16 pt-6">
      <div className="flex flex-col gap-4 border-b border-white/12 pb-5">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-8 w-44 rounded-lg bg-white/12" />
          <Skeleton className="hidden h-5 w-36 rounded-lg bg-white/12 md:block" />
        </div>
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton
              key={index}
              className="h-10 w-28 rounded-xl bg-white/12"
            />
          ))}
        </div>
      </div>

      <Skeleton className="min-h-[min(620px,72svh)] rounded-[26px] bg-white/12" />

      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-28 rounded-lg bg-white/12" />
          <Skeleton className="h-5 w-24 rounded-lg bg-white/12" />
        </div>
        <div className="trueshort-card-grid">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton
              key={index}
              className="aspect-[4/3] rounded-[14px] bg-white/12 sm:aspect-video"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
