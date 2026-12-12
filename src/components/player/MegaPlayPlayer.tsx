"use client";

/**
 * MegaPlayPlayer — anime playback through MegaPlay (megaplay.buzz), the ONLY
 * provider allowed for anime. Movies and TV series never mount this player.
 *
 * Everything provider-facing follows the documented API at
 * https://megaplay.buzz/api (inspected 2026-12-12):
 *   - embed URLs /stream/ani|mal/{id}/{ep}/{sub|dub} (or /stream/s-2/…)
 *   - postMessage events: time | complete | error | watching-log
 *   - origin check against https://megaplay.buzz before trusting messages
 *
 * Documented limitations (kept honest, never papered over):
 *   - no seek / start-at parameter → saved position cannot be resumed;
 *     progress + Continue Watching still track fully.
 *   - some titles are "not synced or mapped to MAL and AniList IDs" → those
 *     show an error state. There is NO fallback to NXSHA, ever.
 *   - a new episode loads a new iframe (MegaPlay has no session-keeping
 *     protocol), so playback of the next episode starts fresh with sound.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MegaPlayProvider,
  MEGAPLAY_IFRAME_ALLOW,
  parseMegaPlayMessage,
  type MegaPlayLanguage,
} from "@/lib/providers/megaplay-provider";
import type { NxshaMediaRef } from "@/lib/nxsha";
import { decideProgressWrite } from "@/lib/nxsha";
import { getProgress, progressKey, saveProgress } from "@/lib/storage";

interface PlayerMeta {
  title: string;
  episodeTitle?: string;
  posterPath: string | null;
  backdropPath: string | null;
}

export interface MegaPlayPlayerProps {
  media: NxshaMediaRef;
  anilistId: number | null;
  idMal: number | null;
  /** MegaPlay episode number within the resolved entry (1 for movies). */
  episode: number;
  matchedTitle: string | null;
  meta: PlayerMeta;
  autoNextEnabled: boolean;
  onAutoNext?: () => void;
}

export function MegaPlayPlayer(props: MegaPlayPlayerProps) {
  const { media, anilistId, idMal, episode, matchedTitle, meta, autoNextEnabled, onAutoNext } = props;
  const [language, setLanguage] = useState<MegaPlayLanguage>("sub");
  const [variant, setVariant] = useState<"ani" | "mal">("ani");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const heldSuspect = useRef(new Map<string, number>());
  const lastTsByKey = useRef(new Map<string, number>());
  const autoNextRef = useRef(onAutoNext);
  useEffect(() => {
    autoNextRef.current = onAutoNext;
  }, [onAutoNext]);

  const embedUrl = useMemo(() => {
    try {
      return MegaPlayProvider.buildEmbedUrl({ anilistId, idMal, episode }, language, variant);
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anilistId, idMal, episode, language, variant, reloadToken]);

  const key = progressKey(media);
  const saved = typeof window === "undefined" ? null : getProgress(key);
  const resumeNote =
    saved && saved.currentTime > 0 && !saved.ended
      ? `You stopped at ${Math.floor(saved.currentTime / 60)}:${String(Math.floor(saved.currentTime % 60)).padStart(2, "0")} — MegaPlay's documented API has no seek, so playback starts at 00:00.`
      : null;

  const storeTimeline = useCallback(
    (currentTime: number, duration: number, percent: number, paused: boolean, ended: boolean) => {
      const action = decideProgressWrite({
        hasStoredEntry: !!getProgress(key),
        seekedThisSession: false,
        currentTime,
        heldTime: heldSuspect.current.get(key) ?? null,
      });
      if (action === "hold") {
        heldSuspect.current.set(key, currentTime);
        return;
      }
      heldSuspect.current.delete(key);
      const lastTs = lastTsByKey.current.get(key) ?? 0;
      lastTsByKey.current.set(key, lastTs + 1);
      saveProgress({
        key,
        mediaType: media.type,
        id: Number(media.id),
        ...(media.type === "tv" ? { season: media.season, episode: media.episode } : {}),
        title: meta.title,
        ...(meta.episodeTitle ? { episodeTitle: meta.episodeTitle } : {}),
        posterPath: meta.posterPath,
        backdropPath: meta.backdropPath,
        currentTime,
        duration,
        percent: Math.max(0, Math.min(1, percent)),
        paused,
        ended,
        updatedAt: Date.now(),
      });
    },
    [key, media, meta],
  );

  // Documented player events. Only the documented shapes are handled; anything
  // else (or a mismatched origin) is ignored.
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      try {
        const parsed = parseMegaPlayMessage(event.data, event.origin);
        if (!parsed) return;
        if (parsed.kind === "time") {
          storeTimeline(parsed.time, parsed.duration, parsed.percent, false, false);
          setStatus((s) => (s === "loading" ? "ready" : s));
        } else if (parsed.kind === "watching-log") {
          const percent = parsed.duration > 0 ? parsed.currentTime / parsed.duration : 0;
          storeTimeline(parsed.currentTime, parsed.duration, percent, false, false);
        } else if (parsed.kind === "complete") {
          const current = getProgress(key);
          const duration = current?.duration ?? 0;
          storeTimeline(duration, duration || 1, 1, false, true);
          if (autoNextEnabled) autoNextRef.current?.();
        } else if (parsed.kind === "error") {
          // Documented "playback fails" event. Same-provider recovery only:
          // try the other documented ID mapping (AniList ↔ MAL), never NXSHA.
          if (variant === "ani" && idMal && anilistId) {
            setVariant("mal");
            setNotice("MegaPlay could not play this title on its AniList mapping — retrying with its MAL mapping (same provider).");
            setStatus("loading");
          } else {
            setStatus("error");
          }
        }
      } catch {
        /* hostile or malformed messages never break the page */
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [key, variant, idMal, anilistId, autoNextEnabled, storeTimeline]);

  const retry = () => {
    setVariant("ani");
    setNotice(null);
    setStatus("loading");
    setReloadToken((t) => t + 1);
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
      {/* Provider identity + audio-language selector (documented sub|dub). */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-ink-2/80 px-4 py-2.5">
        <p className="text-xs font-semibold tracking-wide text-zinc-400">
          <span className="text-accent">MegaPlay</span> · anime
          {matchedTitle && <span className="ml-2 text-zinc-500">via “{matchedTitle}”</span>}
          {variant === "mal" && <span className="ml-2 text-amber-300">MAL mapping</span>}
        </p>
        <div className="flex items-center gap-1.5" role="group" aria-label="Audio language">
          <span className="text-xs text-zinc-500">Audio</span>
          {(["sub", "dub"] as const).map((lang) => (
            <button
              key={lang}
              data-tv-focus
              aria-pressed={language === lang}
              onClick={() => {
                setLanguage(lang);
                setStatus("loading");
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                language === lang ? "bg-accent text-accent-ink" : "glass text-zinc-200 hover:bg-white/15"
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p role="status" className="border-b border-white/10 bg-amber-400/10 px-4 py-2 text-xs text-amber-200">
          {notice}
        </p>
      )}
      {resumeNote && status !== "error" && (
        <p role="status" className="border-b border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400">
          {resumeNote}
        </p>
      )}

      <div className="relative aspect-video w-full bg-black">
        {embedUrl && status !== "error" ? (
          <>
            <iframe
              id="megaplay-player"
              key={`${variant}-${language}-${episode}-${reloadToken}`}
              src={embedUrl}
              title={`${meta.title} — MegaPlay`}
              // No sandbox attribute: MegaPlay's player detects a sandbox and
              // refuses to run ("Remove sandbox to use it") — their documented
              // embed example carries none. Permissions (fullscreen, autoplay,
              // picture-in-picture) come from `allow` instead. The frame is
              // pinned to the trusted megaplay.buzz origin (URL builders +
              // origin-checked messages), and NXSHA's iframe keeps its sandbox.
              allow={MEGAPLAY_IFRAME_ALLOW}
              allowFullScreen
              onLoad={() => setStatus((s) => (s === "loading" ? "ready" : s))}
              className="absolute inset-0 h-full w-full border-0"
            />
            {status === "loading" && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-ink" role="status">
                <div className="flex flex-col items-center gap-4">
                  <span className="h-12 w-12 animate-spin rounded-full border-[3px] border-white/15 border-t-accent" />
                  <p className="text-zinc-300">Loading MegaPlay player…</p>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-6" role="alert">
            <div className="max-w-md text-center">
              <p className="text-4xl">🎬</p>
              <h2 className="mt-3 text-xl font-bold text-white">Anime playback unavailable</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                {embedUrl
                  ? "MegaPlay could not play this episode. Per their documentation some titles are not yet synced to MAL/AniList IDs — or the episode is missing on their side."
                  : "This title could not be mapped to a MegaPlay (MAL/AniList) entry, so there is no MegaPlay stream for it. Per MegaPlay's docs some titles are not mapped yet."}{" "}
                Anime is only ever served by MegaPlay — CINEMA+ will not switch providers.
              </p>
              <button
                data-tv-focus
                onClick={retry}
                className="mt-5 rounded-2xl bg-accent px-7 py-3 font-bold text-accent-ink hover:bg-[#ffd479]"
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
