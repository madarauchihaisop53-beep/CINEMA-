export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-zinc-300" role="status">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/15 border-t-accent" />
      <span className="text-sm font-medium tracking-wide">{label}…</span>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="w-full">
      <div className="skeleton-shimmer aspect-[2/3] rounded-2xl" />
      <div className="skeleton-shimmer mt-2.5 h-4 w-3/4 rounded-lg" />
    </div>
  );
}

export function RowSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="w-[160px] shrink-0 sm:w-[190px]">
          <CardSkeleton />
        </div>
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="skeleton-shimmer h-[68vh] min-h-[430px] w-full sm:h-[78vh] lg:h-[86vh]" />
  );
}
