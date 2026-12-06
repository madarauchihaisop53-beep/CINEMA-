"use client";

import { PosterCard, PosterCardItem } from "./PosterCard";

/** Responsive poster grid (search results, genres, watchlist, list pages). */
export function MediaGrid({ items, emptyMessage }: { items: PosterCardItem[]; emptyMessage?: string }) {
  if (items.length === 0) {
    return (
      <p className="py-16 text-center text-zinc-400">{emptyMessage ?? "No titles found."}</p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((item) => (
        <PosterCard key={`${item.mediaType}-${item.id}`} item={item} />
      ))}
    </div>
  );
}
