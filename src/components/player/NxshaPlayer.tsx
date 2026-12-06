"use client";

/**
 * CINEMA+ — central Nxsha playback component.
 *
 * - Builds embed URLs exclusively via the Nxsha service (src/lib/nxsha.ts).
 * - Uses the official NxshaHistory SDK for real playback progress + resume.
 * - Never estimates progress from iframe-open time: progress is only stored
 *   when Nxsha reports real playback data; otherwise the UI says so.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  NxshaMediaRef,
  buildNxshaEmbedUrl,
  buildHistoryId,
  isPlayable,
  mediaRefFromHistoryMedia,
  mediaRefsEqual,
  NxshaEmbedOptions,
  NXSHA_IFRAME_SANDBOX,
} from "@/lib/nxsha";
import {
  loadNxshaHistorySdk,
  NxshaHistoryController,
  NxshaHistoryEvent,
} from "@/lib/history-sdk";
import { saveProgress, getProgress, progressKey } from "@/lib/storage";
import { formatClock } from "@/lib/format";

export type PlayerStatus =
  | "idle"
  | "loading"
  | "ready"
  | "no-history"
  | "unsupported"
  | "error";

export interface NxshaPlayerProps {
  media: NxshaMediaRef;
  /** Embed options (from user settings). History params are added by the SDK. */
  options: NxshaEmbedOptions;
  title: string;
  episodeTitle?: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  /** Called when the embed switches to another episode by itself. */
  onEmbedNavigate?: (media: NxshaMediaRef) => void;
}

export function NxshaPlayer({
  media,
  options,
  title,
  episodeTitle,
  posterPath,
  backdropPath,
  onEmbedNavigate,
}: NxshaPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const controllerRef = useRef<NxshaHistoryController | null>(null);
  const [status, setStatus] = useState<PlayerStatus>(isPlayable(media) ? "loading" : "error");
  const [resumeNote, setResumeNote] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const expectedRef = useRef(media);
  useEffect(() => {
    expectedRef.current = media;
  }, [media]);

  const embedUrl = buildNxshaEmbedUrl(media, options);
  const historyId = buildHistoryId(media);
  const storageKey = progressKey(media);

  /* -------------------- attach player + history session -------------------- */
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !isPlayable(media)) return;

    let cancelled = false;
    setStatus("loading");
    setResumeNote(null);

    (async () => {
      const sdk = await loadNxshaHistorySdk();
      if (cancelled || !iframeRef.current) return;

      if (!sdk) {
        // SDK unreachable: play without history integration and say so.
        iframe.src = embedUrl;
        setStatus("no-history");
        return;
      }

      try {
        const controller = sdk.attach(iframe, {
          historyId,
          // Leave src unset on the iframe; the SDK loads it with secure history params.
          src: embedUrl,
          onReady() {
            if (cancelled) return;
            setStatus("ready");
            // Resume from real saved progress (never from guessed data).
            const saved = getProgress(storageKey);
            if (
              saved &&
              !saved.ended &&
              saved.duration > 0 &&
              saved.duration - saved.currentTime > 15 &&
              saved.currentTime > 5
            ) {
              const ok = controller.seek(saved.currentTime);
              if (ok) setResumeNote(`Resuming from ${formatClock(saved.currentTime)}`);
            }
          },
          onProgress(event: NxshaHistoryEvent) {
            if (cancelled) return;
            const actual = mediaRefFromHistoryMedia(event.media);
            const expected = expectedRef.current;
            if (!actual) return;

            if (!mediaRefsEqual(actual, expected)) {
              // The embed navigated internally — update the app state, do NOT
              // store the new episode under the old content key.
              onEmbedNavigate?.(actual);
              return;
            }
            if (!event.playback) return;

            saveProgress({
              key: storageKey,
              mediaType: actual.type,
              id: Number(actual.id),
              ...(actual.type === "tv"
                ? { season: actual.season, episode: actual.episode }
                : {}),
              title,
              episodeTitle,
              posterPath: posterPath ?? null,
              backdropPath: backdropPath ?? null,
              currentTime: event.playback.currentTime,
              duration: event.playback.duration,
              percent: event.playback.percent,
              paused: event.playback.paused,
              ended: event.playback.ended,
              updatedAt: Date.now(),
            });
            setStatus("ready");
          },
          onUnsupported(event: NxshaHistoryEvent) {
            if (cancelled) return;
            // Nested third-party provider iframe: no reliable timeline is visible.
            setStatus("unsupported");
            if (event?.reason) console.info("Nxsha history unsupported:", event.reason);
          },
        });
        controllerRef.current = controller;
      } catch (err) {
        console.error("Nxsha player attach failed", err);
        if (!cancelled) {
          try {
            iframe.src = embedUrl;
          } catch {
            /* ignore */
          }
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        controllerRef.current?.destroy();
      } catch {
        /* ignore */
      }
      controllerRef.current = null;
    };
    // reloadToken intentionally forces a fresh session on manual retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedUrl, historyId, reloadToken]);

  /* ----------------------------- load watchdog ----------------------------- */
  useEffect(() => {
    if (status !== "loading") return;
    const t = setTimeout(() => {
      setStatus((s) => (s === "loading" ? "error" : s));
    }, 30_000);
    return () => clearTimeout(t);
  }, [status, reloadToken]);

  useEffect(() => {
    if (resumeNote) {
      const t = setTimeout(() => setResumeNote(null), 6000);
      return () => clearTimeout(t);
    }
  }, [resumeNote]);

  const retry = useCallback(() => {
    const iframe = iframeRef.current;
    if (iframe) iframe.removeAttribute("src");
    setReloadToken((t) => t + 1);
  }, []);

  if (!isPlayable(media)) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-panel">
        <div className="max-w-md px-8 text-center">
          <p className="text-3xl">🎬</p>
          <h2 className="mt-3 text-display text-3xl text-white">Not playable</h2>
          <p className="mt-2 text-zinc-300">
            A playback identifier is missing for this title, so no Nxsha embed URL can be
            generated. CINEMA+ will not pretend it can play.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl shadow-black/60">
        <iframe
          ref={iframeRef}
          id="nxsha-player"
          title={`${title}${episodeTitle ? ` — ${episodeTitle}` : ""}`}
          sandbox={NXSHA_IFRAME_SANDBOX}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="origin"
          className="absolute inset-0 h-full w-full border-0"
        />

        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70">
            <span className="h-12 w-12 animate-spin rounded-full border-[3px] border-white/15 border-t-accent" />
            <p className="text-zinc-200">Loading player…</p>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/85 px-6 text-center">
            <p className="text-4xl">⚠️</p>
            <h3 className="text-display text-3xl text-white">Player failed to load</h3>
            <p className="max-w-md text-zinc-300">
              The Nxsha embed could not be loaded. This can happen offline or when the
              player service is temporarily unreachable.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                data-tv-focus
                onClick={retry}
                className="rounded-xl bg-accent px-6 py-3 font-bold text-accent-ink"
              >
                Retry
              </button>
              <a
                href={buildNxshaEmbedUrl(media, options)}
                target="_blank"
                rel="noopener noreferrer"
                data-tv-focus
                className="rounded-xl border border-white/20 bg-white/10 px-6 py-3 font-semibold text-white"
              >
                Open player in new tab
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Honest status strip */}
      {(resumeNote || status === "unsupported" || status === "no-history") && (
        <div className="mt-3 rounded-xl border border-white/10 bg-panel/80 px-4 py-3 text-sm text-zinc-200">
          {resumeNote && <p>▶ {resumeNote}</p>}
          {status === "unsupported" && (
            <p>
              ℹ️ This server source plays in a nested provider frame, so real playback
              progress cannot be detected. Resume &amp; Continue Watching won’t update for it.
            </p>
          )}
          {status === "no-history" && (
            <p>
              ℹ️ The Nxsha history service is unreachable in this environment. Playback
              works, but progress saving &amp; resume are disabled (nothing is being recorded).
            </p>
          )}
        </div>
      )}

      <p className="mt-2 text-xs text-zinc-500">
        Playback is streamed by the Nxsha embedded player. CINEMA+ stores no video files.
      </p>
    </div>
  );
}
