"use client";

/** Client rows backed by localStorage (hidden automatically when empty). */

import Link from "next/link";
import { useContinueWatching, useWatchlist } from "@/hooks/useLibrary";
import { MediaRow } from "./MediaRow";
import { PosterCardItem } from "./PosterCard";
import { episodeLabel } from "@/lib/format";

export function ContinueWatchingRow() {
  const entries = useContinueWatching();
  if (entries.length === 0) return null;

  const items: PosterCardItem[] = entries.map((e) => ({
    id: e.id,
    mediaType: e.mediaType,
    title: e.title,
    posterPath: e.posterPath,
    voteAverage: 0,
    subtitle:
      e.mediaType === "tv" && e.season != null && e.episode != null
        ? `${episodeLabel(e.season, e.episode)} · ${e.percent}% watched`
        : `${e.percent}% watched`,
    progressPercent: e.percent,
    href:
      e.mediaType === "movie"
        ? `/watch/movie/${e.id}`
        : `/watch/tv/${e.id}/${e.season ?? 1}/${e.episode ?? 1}`,
  }));

  return <MediaRow title="Continue Watching" items={items} seeAllHref="/continue-watching" />;
}

export function WatchlistRow() {
  const items = useWatchlist();
  if (items.length === 0) return null;

  const cards: PosterCardItem[] = items.map((w) => ({
    id: w.id,
    mediaType: w.mediaType,
    title: w.title,
    posterPath: w.posterPath,
    voteAverage: w.voteAverage,
    year: w.year,
  }));

  return <MediaRow title="My List" items={cards} seeAllHref="/watchlist" />;
}

export function RecentlyWatchedRow() {
  return <ContinueWatchingRow />;
}

export function LibraryHint() {
  return (
    <div className="px-4 pt-6 sm:px-6 lg:px-10">
      <div className="rounded-2xl border border-white/8 bg-panel/50 px-6 py-5 text-sm text-zinc-400">
        Tip for TV remote: use <b className="text-white">← ↑ → ↓</b> to move, <b className="text-white">OK</b> to
        select, <b className="text-white">Back</b> to return. Your{" "}
        <Link href="/watchlist" data-tv-focus className="rounded text-accent underline">
          My List
        </Link>{" "}
        and progress live on this device — no account needed.
      </div>
    </div>
  );
}
