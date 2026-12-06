"use client";

/**
 * Season & episode selector for the watch page (remote-friendly).
 * Episode metadata comes from TMDb (passed in / lazily fetched via the proxy).
 */

import Image from "next/image";
import { useEffect, useState } from "react";
import { apiGet } from "@/lib/client-api";
import type { TmdbSeasonDetails, TmdbSeasonSummary } from "@/lib/tmdb";
import { tmdbImageUrl } from "@/lib/images";
import { episodeLabel, formatClock, formatRating } from "@/lib/format";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";

export function EpisodeList({
  tvId,
  seasons,
  currentSeason,
  currentEpisode,
  seasonData,
  onPlay,
}: {
  tvId: number;
  seasons: TmdbSeasonSummary[];
  currentSeason: number;
  currentEpisode: number;
  /** Preloaded season payload (from the server page). */
  seasonData?: TmdbSeasonDetails | null;
  onPlay: (season: number, episode: number) => void;
}) {
  const playableSeasons = seasons.filter((s) => s.episode_count > 0);
  const [season, setSeason] = useState(currentSeason);
  const [data, setData] = useState<TmdbSeasonDetails | null>(seasonData ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (season === currentSeason && seasonData) {
      setData(seasonData);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiGet<TmdbSeasonDetails>(`tv/${tvId}/season/${season}`)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message || "Could not load episodes.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tvId, season, currentSeason, seasonData]);

  return (
    <div className="flex flex-col gap-4 pb-8">
      <Select
        label="Season"
        value={String(season)}
        onChange={(v) => setSeason(Number(v))}
        options={playableSeasons.map((s) => ({
          value: String(s.season_number),
          label: `${s.name || `Season ${s.season_number}`} · ${s.episode_count} episodes`,
        }))}
      />

      {loading && <Spinner label="Loading episodes" />}
      {error && <p className="text-sm text-red-300">{error}</p>}

      {data && !loading && (
        <ul className="flex flex-col gap-2">
          {data.episodes.map((ep) => {
            const active = ep.season_number === currentSeason && ep.episode_number === currentEpisode;
            return (
              <li key={ep.id}>
                <button
                  data-tv-focus
                  onClick={() => onPlay(ep.season_number, ep.episode_number)}
                  className={`flex w-full gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                    active
                      ? "border-accent/70 bg-accent/10"
                      : "border-white/8 bg-white/[0.03] hover:bg-white/[0.07]"
                  }`}
                >
                  <div className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg bg-black/50">
                    {ep.still_path ? (
                      <Image
                        src={tmdbImageUrl(ep.still_path, "w300")!}
                        alt=""
                        fill
                        sizes="120px"
                        loading="lazy"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xl">🎞️</div>
                    )}
                    <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {formatClock((ep.runtime ?? 0) * 60)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span className={active ? "text-accent" : "text-zinc-400"}>
                        {episodeLabel(ep.season_number, ep.episode_number)}
                      </span>
                      <span className="truncate">{ep.name}</span>
                    </p>
                    {ep.overview && (
                      <p className="mt-1 line-clamp-1-2 text-xs leading-relaxed text-zinc-400">
                        {ep.overview}
                      </p>
                    )}
                    {ep.vote_average > 0 && (
                      <p className="mt-1 text-xs font-semibold text-amber-300">
                        ★ {formatRating(ep.vote_average)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${
                        active ? "bg-accent text-accent-ink" : "bg-white/10 text-white"
                      }`}
                      aria-hidden
                    >
                      ▶
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
