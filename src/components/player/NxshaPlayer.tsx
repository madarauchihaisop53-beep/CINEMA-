"use client";

/**
 * CINEMA+ — central Nxsha playback component.
 *
 * - Builds embed URLs exclusively via the Nxsha service (src/lib/nxsha.ts).
 * - Uses the official NxshaHistory SDK for real playback progress + resume.
 * - Never estimates progress from iframe-open time: progress is only stored
 *   when Nxsha reports real playback data; otherwise the UI says so.
 *
 * Auto-next / internal embed navigation (documented behaviour):
 * "When the embed navigates internally, callbacks preserve the opt-in
 * parameters but identify the newly active episode. Update your application
 * state…do not store a new episode under an old content key."
 *   - the documented raw postMessage channel detects switches immediately
 *     (progress is throttled to 5s; play/ready events are not) and is the
 *     authoritative save path: the SDK drops messages whose historyId rotates
 *     after an internal navigation and ignores sessions that did not start
 *     with `ready`, while the raw path keeps the wire's stamps intact;
 *   - progress is ALWAYS stored under the key of `event.media` (never the
 *     page's episode), so one episode's position can never leak into another;
 *   - resume-seek only happens for the episode the user intentionally opened
 *     (session media), only from that exact episode's own saved progress, and
 *     never into the final moments of an episode (isResumableProgress);
 *   - when the embed has already navigated to the page's episode, the live
 *     session is kept (no iframe reload that would restart playback or lose
 *     audio activation);
 *   - sessionId + sequence + event-timestamp monotonicity discard stale and
 *     duplicate events.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  NxshaMediaRef,
  buildNxshaEmbedUrl,
  buildHistoryId,
  isPlayable,
  mediaRefFromHistoryMedia,
  mediaRefsEqual,
  isNewerSessionEvent,
  isResumableProgress,
  decideProgressWrite,
  NxshaEmbedOptions,
  NXSHA_IFRAME_SANDBOX,
  NXSHA_ORIGIN,
  SessionStamp,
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

interface PlayerSession {
  media: NxshaMediaRef;
  optionsKey: string;
  controller: NxshaHistoryController | null;
  rawHandler: ((event: MessageEvent) => void) | null;
  rawStamp: SessionStamp | null;
  seekedKeys: Set<string>;
  heldSuspect: Map<string, number>;
  cancelled: boolean;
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
  const sessionRef = useRef<PlayerSession | null>(null);
  const [status, setStatus] = useState<PlayerStatus>(isPlayable(media) ? "loading" : "error");
  const [resumeNote, setResumeNote] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const expectedRef = useRef(media); // the episode this page is showing
  const navigatedRef = useRef<NxshaMediaRef | null>(null); // what the iframe plays (after internal navigation)

  useEffect(() => {
    expectedRef.current = media;
  }, [media]);

  const embedUrl = buildNxshaEmbedUrl(media, options);
  const historyId = buildHistoryId(media);

  /* --------------------- embed navigation (auto-next) --------------------- */

  // Monotonic event-timestamp guard: the embed/SDK may deliver buffered
  // backlog events (e.g. the session's original "initial progress" for the
  // previous episode) AFTER a switch already happened. Event timestamps come
  // from the same clock, so anything older than our last accepted navigation
  // is stale and must never navigate (or save) again.
  const lastNavTsRef = useRef(0);

  const handleEmbedNavigate = useCallback(
    (actual: NxshaMediaRef, eventTs: number) => {
      // Unknown clock → assume newer (dedupe below still applies).
      const ts = eventTs || lastNavTsRef.current + 1;
      if (ts < lastNavTsRef.current) return; // stale backlog
      // Dedupe: repeated events for the same target never re-navigate.
      if (navigatedRef.current && mediaRefsEqual(actual, navigatedRef.current)) return;
      lastNavTsRef.current = ts;
      navigatedRef.current = actual;
      onEmbedNavigate?.(actual);
    },
    [onEmbedNavigate],
  );

  /* --------------------------- session lifecycle --------------------------- */

  const destroySession = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.cancelled = true;
    if (session.rawHandler) window.removeEventListener("message", session.rawHandler);
    try {
      session.controller?.destroy();
    } catch {
      /* ignore */
    }
    sessionRef.current = null;
  }, []);

  // Start a session — or KEEP the live one when the embed already auto-navigated
  // to exactly this episode (re-attaching would reload the iframe and restart
  // playback / re-apply stale progress).
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !isPlayable(media)) return;

    const optionsKey = JSON.stringify(options);
    const session = sessionRef.current;
    if (
      session &&
      !session.cancelled &&
      navigatedRef.current &&
      mediaRefsEqual(media, navigatedRef.current) &&
      session.optionsKey === optionsKey
    ) {
      return; // auto-next already landed here: keep the running session
    }

    // Fresh session (first load, manual episode pick, options change, retry).
    destroySession();
    navigatedRef.current = null;
    // A fresh session must be a FRESH LOAD (per the docs: "A new iframe load
    // creates a new player session"). The SDK skips re-setting an identical
    // src, but the embed may have drifted to another episode internally while
    // src stayed — so clear it to force a clean navigation.
    iframe.removeAttribute("src");

    const newSession: PlayerSession = {
      media,
      optionsKey,
      controller: null,
      rawHandler: null,
      rawStamp: null,
      seekedKeys: new Set(),
      heldSuspect: new Map(),
      cancelled: false,
    };
    sessionRef.current = newSession;
    setStatus("loading");
    setResumeNote(null);

    /** The episode the user intentionally opened (resume-seek gate). */
    const sessionMedia = media;
    /** Metadata may only attach to the intentional episode — never copy it. */
    const metaFor = (actual: NxshaMediaRef) => ({
      title,
      episodeTitle: mediaRefsEqual(actual, sessionMedia) ? episodeTitle : undefined,
      posterPath: posterPath ?? null,
      backdropPath: backdropPath ?? null,
    });

    (async () => {
      const sdk = await loadNxshaHistorySdk();
      if (newSession.cancelled || !iframeRef.current) return;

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
          onReady(event: NxshaHistoryEvent) {
            if (newSession.cancelled) return;
            setStatus("ready");

            // Resume ONLY when the user intentionally opened this exact episode
            // and it has its own saved progress. Auto-nexted episodes always
            // start at 00:00 (never from another episode's ending).
            const actual = mediaRefFromHistoryMedia(event.media);
            if (!actual) return;
            if (!mediaRefsEqual(actual, sessionMedia) || !mediaRefsEqual(actual, expectedRef.current)) {
              return;
            }
            const key = progressKey(actual);
            if (newSession.seekedKeys.has(key)) return; // one resume-seek per session
            const saved = getProgress(key);
            if (isResumableProgress(saved)) {
              const ok = controller.seek(saved!.currentTime);
              if (ok) {
                newSession.seekedKeys.add(key);
                setResumeNote(`Resuming from ${formatClock(saved!.currentTime)}`);
              }
            }
          },
          onProgress(event: NxshaHistoryEvent) {
            if (newSession.cancelled) return;
            // Progress SAVING and embed-navigation detection happen exclusively
            // in the raw postMessage listener below: the SDK drops messages
            // whose historyId rotates after an internal navigation (and any
            // session that did not start with `ready`), so the raw path — which
            // preserves the wire's sessionId/sequence stamps — is authoritative.
            // These SDK callbacks only update status.
            const actual = mediaRefFromHistoryMedia(event.media);
            if (!actual) return;
            if (mediaRefsEqual(actual, expectedRef.current) && event.playback) {
              setStatus("ready");
            }
          },
          onEvent(event: NxshaHistoryEvent) {
            if (newSession.cancelled) return;
            // Intentionally not used for navigation — see onProgress note.
            if (event.event === "ready") setStatus("ready");
          },
          onUnsupported(event: NxshaHistoryEvent) {
            if (newSession.cancelled) return;
            // Nested third-party provider iframe: no reliable timeline is visible.
            setStatus("unsupported");
            if (event?.reason) console.info("Nxsha history unsupported:", event.reason);
          },
        });
        newSession.controller = controller;

        // Documented raw postMessage channel (Nxsha history guide) as an
        // immediate, unthrottled signal alongside the SDK callbacks. Per the
        // docs: validate origin + source + shape + historyId (the payload
        // historyId is an opaque correlation token — accept the session id or
        // a rotated one derived from the event's own media), and use
        // sessionId/sequence to discard stale events. This fast path is what
        // makes auto-next sync instant (play/ready are not throttled).
        const rawHandler = (event: MessageEvent) => {
          if (newSession.cancelled) return;
          try {
            if (event.origin !== NXSHA_ORIGIN) return;
            if (event.source !== iframe.contentWindow) return;
            const data = event.data as NxshaHistoryEvent | null;
            if (!data || data.type !== "nxsha:history" || data.version !== 1) return;
            const actual = mediaRefFromHistoryMedia(
              (data.media ?? {}) as NxshaHistoryEvent["media"],
            );
            if (!actual) return;
            const idOk =
              data.historyId === historyId || data.historyId === buildHistoryId(actual);
            if (!idOk) return;
            const stamp = stampOf(data);
            if (!isNewerSessionEvent(newSession.rawStamp, stamp)) return;
            newSession.rawStamp = stamp;

            const isCurrent = mediaRefsEqual(actual, expectedRef.current);
            if (!isCurrent) {
              handleEmbedNavigate(actual, Number(data.timestamp) || 0);
            }
            // Save EVERY timeline-bearing event (progress|play|pause|seeked|
            // ended — the documented onProgress semantics). Storing `ended` is
            // what keeps finished episodes out of resume. The first write for
            // an episode with no saved progress is held until confirmed, so a
            // stale flush labelled with the new episode can never park the
            // previous episode's position in this episode's key.
            if (data.playback && data.event !== "ready" && data.event !== "unsupported") {
              const key = progressKey(actual);
              const action = decideProgressWrite({
                hasStoredEntry: !!getProgress(key),
                seekedThisSession: newSession.seekedKeys.has(key),
                currentTime: data.playback.currentTime,
                heldTime: newSession.heldSuspect.get(key) ?? null,
              });
              if (action === "hold") {
                newSession.heldSuspect.set(key, data.playback.currentTime);
              } else {
                newSession.heldSuspect.delete(key);
                storeEventProgress(data, actual, metaFor(actual), Number(data.timestamp) || 0);
                if (isCurrent) setStatus("ready");
              }
            }
          } catch {
            /* hostile or malformed messages never break the page */
          }
        };
        newSession.rawHandler = rawHandler;
        window.addEventListener("message", rawHandler);
      } catch (err) {
        console.error("Nxsha player attach failed", err);
        if (!newSession.cancelled) {
          try {
            iframe.src = embedUrl;
          } catch {
            /* ignore */
          }
          setStatus("error");
        }
      }
    })();
    // reloadToken intentionally forces a fresh session on manual retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedUrl, historyId, reloadToken]);

  // Destroy only on unmount (or via destroySession when replacing a session).
  useEffect(() => {
    return () => {
      destroySession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

/* ------------------------------ helpers ------------------------------ */

function stampOf(event: NxshaHistoryEvent): SessionStamp {
  return { sessionId: event.sessionId, sequence: Number(event.sequence) };
}

/**
 * Persist real playback progress under the event's OWN media identity —
 * never under the page's episode ("do not store a new episode under an old
 * content key"). Metadata that cannot be known for an auto-navigated episode
 * is omitted rather than copied from the previous episode. Events older than
 * the last stored state for that key (stale backlog) are ignored.
 */
const lastSavedTsByKey = new Map<string, number>();
function storeEventProgress(
  event: NxshaHistoryEvent,
  actual: NxshaMediaRef,
  meta: {
    title: string;
    episodeTitle?: string;
    posterPath: string | null;
    backdropPath: string | null;
  },
  eventTs: number,
): void {
  const playback = event.playback;
  if (!playback) return;
  const key = progressKey(actual);
  const lastTs = lastSavedTsByKey.get(key) ?? 0;
  const ts = eventTs || lastTs + 1; // unknown clock → assume newer
  if (ts < lastTs) return; // stale backlog — never regress progress
  lastSavedTsByKey.set(key, ts);
  saveProgress({
    key,
    mediaType: actual.type,
    id: Number(actual.id),
    ...(actual.type === "tv" ? { season: actual.season, episode: actual.episode } : {}),
    title: meta.title,
    ...(meta.episodeTitle ? { episodeTitle: meta.episodeTitle } : {}),
    posterPath: meta.posterPath,
    backdropPath: meta.backdropPath,
    currentTime: playback.currentTime,
    duration: playback.duration,
    percent: playback.percent,
    paused: playback.paused,
    ended: playback.ended,
    updatedAt: Date.now(),
  });
}
