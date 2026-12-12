"use client";

/**
 * Watch page shell: Nxsha player + TV-friendly controls.
 * Used by /watch/movie/[id] and /watch/tv/[id]/[season]/[episode].
 */

import Image from "next/image";
import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  NxshaMediaRef,
  NxshaEmbedOptions,
  buildNxshaDownloadUrl,
} from "@/lib/nxsha";
import type { PlaybackDescriptor } from "@/lib/providers/types";
import type { TmdbSeasonDetails, TmdbSeasonSummary } from "@/lib/tmdb";
import { tmdbImageUrl } from "@/lib/images";
import { episodeLabel } from "@/lib/format";
import { usePlayerSettings } from "@/hooks/useLibrary";
import { useFullscreenOrientation } from "@/hooks/useFullscreenOrientation";
import { registerBackHandler } from "@/lib/back";
import { NxshaPlayer } from "./NxshaPlayer";
import { MegaPlayPlayer } from "./MegaPlayPlayer";
import { PlayerSettingsPanel } from "./PlayerSettings";
import { EpisodeList } from "./EpisodeList";
import { WatchlistButton } from "@/components/content/WatchlistButton";
import type { WatchlistItem } from "@/lib/storage";

interface TvContext {
  tvId: number;
  seasons: TmdbSeasonSummary[];
  currentSeason: number;
  currentEpisode: number;
  seasonData?: TmdbSeasonDetails | null;
}

export interface WatchShellProps {
  media: NxshaMediaRef;
  /** Strict provider routing: nxsha for movies/TV, megaplay for anime. */
  playback: PlaybackDescriptor;
  title: string;
  subtitle?: string;
  overview?: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  detailsHref: string;
  tv?: TvContext;
  watchlistItem?: WatchlistItem;
}

function neighbors(
  seasons: TmdbSeasonSummary[],
  season: number,
  episode: number,
): { prev: { season: number; episode: number } | null; next: { season: number; episode: number } | null } {
  const list = [...seasons]
    .filter((s) => s.episode_count > 0)
    .sort((a, b) => a.season_number - b.season_number);
  const idx = list.findIndex((s) => s.season_number === season);
  const current = idx >= 0 ? list[idx] : null;

  let prev: { season: number; episode: number } | null = null;
  let next: { season: number; episode: number } | null = null;

  if (episode > 1) prev = { season, episode: episode - 1 };
  else if (idx > 0) prev = { season: list[idx - 1].season_number, episode: list[idx - 1].episode_count };

  if (current && episode < current.episode_count) next = { season, episode: episode + 1 };
  else if (idx >= 0 && idx < list.length - 1) next = { season: list[idx + 1].season_number, episode: 1 };

  return { prev, next };
}

export function WatchShell(props: WatchShellProps) {
  const { media, title, subtitle, overview, posterPath, backdropPath, detailsHref, tv } = props;
  const router = useRouter();
  const [settings, updateSettings] = usePlayerSettings();
  const [drawer, setDrawer] = useState<"episodes" | "settings" | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastEmbedNavRef = useRef<string>("");

  // Mobile: fullscreen → landscape, exit/navigate away → portrait.
  useFullscreenOrientation();

  // Drawers intercept Back/Esc before browser history.
  useEffect(() => {
    return registerBackHandler(() => {
      if (drawer) {
        setDrawer(null);
        return true;
      }
      return false;
    });
  }, [drawer]);

  const options: NxshaEmbedOptions = useMemo(
    () => ({
      autoplay: settings.autoplay,
      muted: settings.muted,
      fullscreen: settings.fullscreen,
      autoplayNext: settings.autoplayNext,
      sub: settings.sub || undefined,
      lang: settings.lang || undefined,
      color: settings.color,
      server: settings.server || undefined,
      oneServer: settings.server ? settings.oneServer : undefined,
      disableDlButton: settings.disableDlButton,
      disableAppAd: settings.disableAppAd,
    }),
    [settings],
  );

  const onEmbedNavigate = useCallback(
    (next: NxshaMediaRef) => {
      // Dedupe auto-next events: one navigation per episode change. router.replace
      // (never push) keeps history clean and the Back button sane.
      const target =
        next.type === "tv"
          ? `/watch/tv/${next.id}/${next.season}/${next.episode}`
          : `/watch/movie/${next.id}`;
      if (lastEmbedNavRef.current === target) return;
      lastEmbedNavRef.current = target;
      router.replace(target);
    },
    [router],
  );

  const goEpisode = useCallback(
    (season: number, episode: number) => {
      if (!tv) return;
      setDrawer(null);
      router.push(`/watch/tv/${tv.tvId}/${season}/${episode}`);
    },
    [router, tv],
  );

  const nav = tv ? neighbors(tv.seasons, tv.currentSeason, tv.currentEpisode) : null;

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      el.requestFullscreen?.().catch(() => {
        /* browser/permissions may deny — the player keeps its own fullscreen control */
      });
    }
  };

  return (
    <div ref={containerRef} className="min-h-screen bg-ink">
      {/* Top bar */}
      <div className="sticky top-0 z-40 bg-gradient-to-b from-black via-black/80 to-transparent">
        <div className="mx-auto flex w-full max-w-[1800px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <button
            data-tv-focus
            onClick={() => router.push(detailsHref)}
            className="glass rounded-xl px-4 py-2.5 font-semibold text-white hover:bg-white/20"
          >
            ← Back
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-white sm:text-2xl">
              {title}
              {tv && (
                <span className="ml-2 text-accent">{episodeLabel(tv.currentSeason, tv.currentEpisode)}</span>
              )}
            </h1>
            {subtitle && <p className="truncate text-sm text-zinc-300">{subtitle}</p>}
          </div>
          {props.watchlistItem && <WatchlistButton item={props.watchlistItem} size="sm" />}
        </div>
      </div>

      {/* Player — strict provider separation: MegaPlay for anime, NXSHA for movies/TV. */}
      <div className="mx-auto w-full max-w-[1800px] px-2 sm:px-6 lg:px-10">
        {props.playback.provider === "megaplay" ? (
          <MegaPlayPlayer
            media={media}
            anilistId={props.playback.anilistId}
            idMal={props.playback.idMal}
            episode={props.playback.episode}
            matchedTitle={props.playback.matchedTitle}
            meta={{ title, episodeTitle: subtitle, posterPath: posterPath ?? null, backdropPath: backdropPath ?? null }}
            autoNextEnabled={settings.autoplayNext !== false}
            onAutoNext={() => nav?.next && goEpisode(nav.next.season, nav.next.episode)}
          />
        ) : (
          <NxshaPlayer
            media={media}
            options={options}
            title={title}
            episodeTitle={subtitle}
            posterPath={posterPath}
            backdropPath={backdropPath}
            onEmbedNavigate={onEmbedNavigate}
          />
        )}
      </div>

      {/* Controls */}
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {tv && (
            <>
              <button
                data-tv-focus
                disabled={!nav?.prev}
                onClick={() => nav?.prev && goEpisode(nav.prev.season, nav.prev.episode)}
                className="glass rounded-xl px-5 py-3 font-semibold text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
              >
                ◀ Previous episode
              </button>
              <button
                data-tv-focus
                disabled={!nav?.next}
                onClick={() => nav?.next && goEpisode(nav.next.season, nav.next.episode)}
                className="rounded-xl bg-accent px-5 py-3 font-bold text-accent-ink hover:bg-[#ffd479] disabled:cursor-not-allowed disabled:opacity-35"
              >
                Next episode ▶
              </button>
              <button
                data-tv-focus
                onClick={() => setDrawer(drawer === "episodes" ? null : "episodes")}
                className="glass rounded-xl px-5 py-3 font-semibold text-white hover:bg-white/20"
              >
                ☰ Episodes
              </button>
            </>
          )}
          <button
            data-tv-focus
            onClick={toggleFullscreen}
            className="glass rounded-xl px-5 py-3 font-semibold text-white hover:bg-white/20"
          >
            ⛶ Fullscreen
          </button>
          <button
            data-tv-focus
            onClick={() => setDrawer(drawer === "settings" ? null : "settings")}
            className="glass rounded-xl px-5 py-3 font-semibold text-white hover:bg-white/20"
          >
            ⚙️ Player settings
          </button>
          {props.playback.provider === "nxsha" && (
            <a
              href={buildNxshaDownloadUrl(media)}
              target="_blank"
              rel="noopener noreferrer"
              data-tv-focus
              className="glass rounded-xl px-5 py-3 text-sm font-semibold text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              Download options ↗
            </a>
          )}
        </div>

        {overview && (
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">{overview}</p>
        )}
        <p className="mt-3 text-xs text-zinc-500">
          Tip: press OK on the player for its own controls (quality, speed, subtitles).
          Remote Back closes panels first, then leaves the player.
        </p>
      </div>

      {/* Drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            aria-label="Close panel"
            onClick={() => setDrawer(null)}
            className="absolute inset-0 bg-black/70"
          />
          <aside className="drawer-in relative flex h-full w-full max-w-[520px] flex-col overflow-y-auto border-l border-white/10 bg-ink-2/95 backdrop-blur-xl p-5">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-display text-3xl text-white">
                {drawer === "episodes" ? "Episodes" : "Player settings"}
              </h2>
              <button
                data-tv-focus
                onClick={() => setDrawer(null)}
                className="glass rounded-xl px-4 py-2.5 font-semibold text-white hover:bg-white/20"
              >
                ✕ Close
              </button>
            </div>

            {drawer === "settings" ? (
              <PlayerSettingsPanel settings={settings} onChange={updateSettings} />
            ) : (
              tv && (
                <EpisodeList
                  tvId={tv.tvId}
                  seasons={tv.seasons}
                  currentSeason={tv.currentSeason}
                  currentEpisode={tv.currentEpisode}
                  seasonData={tv.seasonData}
                  onPlay={goEpisode}
                />
              )
            )}
          </aside>
        </div>
      )}

      {/* Subtle backdrop art on long pages */}
      {backdropPath && (
        <div className="pointer-events-none mt-10 h-40 w-full overflow-hidden opacity-20">
          <Image
            src={tmdbImageUrl(backdropPath, "w1280")!}
            alt=""
            width={1280}
            height={400}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
      )}
    </div>
  );
}
