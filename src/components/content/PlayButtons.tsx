"use client";

/**
 * Play / Resume buttons on detail pages.
 * "Resume" appears only when real playback progress exists in localStorage.
 */

import Link from "next/link";
import { useLatestForShow, useProgressFor } from "@/hooks/useLibrary";
import { formatClock } from "@/lib/format";

export function MoviePlayButton({ movieId }: { movieId: number }) {
  const progress = useProgressFor({ type: "movie", id: movieId });
  const resumable =
    progress && !progress.ended && progress.percent > 2 && progress.percent < 95 && progress.currentTime > 10;

  return (
    <Link
      href={`/watch/movie/${movieId}`}
      data-tv-focus
      className="inline-flex min-w-[190px] items-center justify-center gap-2 rounded-xl bg-accent px-7 py-3.5 text-lg font-bold text-accent-ink hover:bg-[#ffd479]"
    >
      <span aria-hidden>▶</span>
      {resumable ? `Resume · ${formatClock(progress!.currentTime)}` : "Play"}
    </Link>
  );
}

export function TvPlayButtons({
  tvId,
  startSeason = 1,
  startEpisode = 1,
}: {
  tvId: number;
  startSeason?: number;
  startEpisode?: number;
}) {
  const latest = useLatestForShow(tvId);
  const resumable =
    latest &&
    latest.mediaType === "tv" &&
    !latest.ended &&
    latest.percent > 2 &&
    latest.percent < 95 &&
    latest.season != null &&
    latest.episode != null;

  const href = resumable
    ? `/watch/tv/${tvId}/${latest!.season}/${latest!.episode}`
    : `/watch/tv/${tvId}/${startSeason}/${startEpisode}`;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href={href}
        data-tv-focus
        className="inline-flex min-w-[190px] items-center justify-center gap-2 rounded-xl bg-accent px-7 py-3.5 text-lg font-bold text-accent-ink hover:bg-[#ffd479]"
      >
        <span aria-hidden>▶</span>
        {resumable
          ? `Resume S${latest!.season} E${latest!.episode}`
          : `Play S${startSeason} E${startEpisode}`}
      </Link>
      {resumable && (
        <Link
          href={`/watch/tv/${tvId}/${startSeason}/${startEpisode}`}
          data-tv-focus
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-6 py-3.5 font-semibold text-white hover:bg-white/20"
        >
          Start from S{startSeason} E{startEpisode}
        </Link>
      )}
    </div>
  );
}
