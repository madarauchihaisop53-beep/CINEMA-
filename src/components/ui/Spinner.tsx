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
    <div className="w-full animate-pulse">
      <div className="aspect-[2/3] rounded-xl bg-white/5" />
      <div className="mt-2 h-4 w-3/4 rounded bg-white/5" />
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
