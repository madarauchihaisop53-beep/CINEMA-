"use client";

import { useWatchlistToggle } from "@/hooks/useLibrary";
import type { WatchlistItem } from "@/lib/storage";

/** Add / remove toggle for the personal watchlist (localStorage). */
export function WatchlistButton({
  item,
  size = "md",
  className = "",
}: {
  item: WatchlistItem;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { inList, toggle, enabled } = useWatchlistToggle(item);
  if (!enabled) return null;

  const sizeCls =
    size === "sm"
      ? "px-3.5 py-2 text-sm rounded-lg"
      : size === "lg"
        ? "px-7 py-3.5 text-lg rounded-xl"
        : "px-5 py-2.5 text-base rounded-xl";

  return (
    <button
      data-tv-focus
      onClick={toggle}
      aria-pressed={inList}
      className={`inline-flex items-center justify-center gap-2 border font-semibold transition-colors ${
        inList
          ? "border-white/25 bg-white/20 text-white hover:bg-white/30"
          : "border-white/15 bg-white/10 text-white hover:bg-white/20"
      } ${sizeCls} ${className}`}
    >
      <span aria-hidden className="text-lg leading-none">
        {inList ? "✓" : "+"}
      </span>
      {inList ? "In My List" : "My List"}
    </button>
  );
}
