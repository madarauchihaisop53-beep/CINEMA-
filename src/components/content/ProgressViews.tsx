"use client";

/**
 * Continue Watching / Recently Watched views (localStorage playback history).
 * Entries appear ONLY from real Nxsha playback callbacks.
 */

import Link from "next/link";
import Image from "next/image";
import { useContinueWatching, useRecentlyWatched } from "@/hooks/useLibrary";
import { tmdbImageUrl } from "@/lib/images";
import { episodeLabel, formatClock } from "@/lib/format";
import { EmptyState } from "@/components/ui/ErrorState";
import { Button } from "@/components/ui/Button";
import { removeProgress, allProgress } from "@/lib/storage";

function watchHref(e: { mediaType: "movie" | "tv"; id: number; season?: number; episode?: number }) {
  return e.mediaType === "movie"
    ? `/watch/movie/${e.id}`
    : `/watch/tv/${e.id}/${e.season ?? 1}/${e.episode ?? 1}`;
}

function detailsHref(e: { mediaType: "movie" | "tv"; id: number }) {
  return e.mediaType === "movie" ? `/movie/${e.id}` : `/tv/${e.id}`;
}

function ProgressCard({
  entry,
  showResume,
}: {
  entry: ReturnType<typeof useContinueWatching>[number];
  showResume: boolean;
}) {
  const img = tmdbImageUrl(entry.posterPath, "w342") ?? tmdbImageUrl(entry.backdropPath, "w342");
  return (
    <div className="overflow-hidden rounded-2xl border border-white/8 bg-panel/70">
      <Link href={watchHref(entry)} data-tv-focus className="block">
        <div className="relative aspect-video w-full bg-black/40">
          {img ? (
            <Image src={img} alt={entry.title} fill sizes="320px" loading="lazy" className="object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl text-zinc-600">🎞️</div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-2 bg-white/15">
            <div className="progress-bar h-full" style={{ width: `${Math.min(100, entry.percent)}%` }} />
          </div>
          {showResume && (
            <span className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-2xl text-white">
              ▶
            </span>
          )}
        </div>
      </Link>
      <div className="p-4">
        <p className="font-semibold text-white">{entry.title}</p>
        <p className="mt-0.5 text-sm text-zinc-400">
          {entry.mediaType === "tv" && entry.season != null && entry.episode != null
            ? `${episodeLabel(entry.season, entry.episode)}${entry.episodeTitle ? ` · ${entry.episodeTitle}` : ""}`
            : entry.ended
              ? "Finished"
              : `Left at ${formatClock(entry.currentTime)}`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={watchHref(entry)}
            data-tv-focus
            className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-ink"
          >
            {entry.ended ? "Watch again" : "Resume"}
          </Link>
          <Link
            href={detailsHref(entry)}
            data-tv-focus
            className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white"
          >
            Details
          </Link>
          <button
            data-tv-focus
            onClick={() => removeProgress(entry.key)}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/10"
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

export function ContinueWatchingView() {
  const entries = useContinueWatching();
  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-14 sm:px-6 lg:px-10">
      {entries.length === 0 ? (
        <EmptyState
          title="Nothing in progress"
          message="Start watching something and real playback progress will appear here — only when the player can actually report it."
          ctaHref="/"
          ctaLabel="Find something great"
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((e) => (
            <ProgressCard key={e.key} entry={e} showResume />
          ))}
        </div>
      )}
    </div>
  );
}

export function RecentlyWatchedView() {
  const entries = useRecentlyWatched();
  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-14 sm:px-6 lg:px-10">
      {entries.length === 0 ? (
        <EmptyState
          title="No watch history yet"
          message="Titles you play will be listed here with their real playback progress."
          ctaHref="/movies"
          ctaLabel="Browse movies"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((e) => (
              <ProgressCard key={e.key} entry={e} showResume={false} />
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Button
              variant="danger"
              onClick={() => {
                if (confirm("Clear all watch history on this device?")) {
                  allProgress().forEach((e) => removeProgress(e.key));
                }
              }}
            >
              Clear watch history
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
