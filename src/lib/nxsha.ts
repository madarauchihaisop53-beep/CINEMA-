/**
 * CINEMA+ — Nxsha.space playback service.
 *
 * Single source of truth for every playback URL in the app.
 * Implements ONLY the endpoints and query parameters documented at:
 *   https://nxsha.space/embed
 *   https://nxsha.space/embed-playback-guide.md
 *   https://nxsha.space/embed-history-guide.md
 *
 * Endpoints:
 *   /embed/movie/{tmdb_or_imdb_id}
 *   /embed/tv/{tmdb_or_imdb_id}/{season}/{episode}
 *   /dl/movie/{tmdb_or_imdb_id}                     (download page — linked, not rehosted)
 *   /dl/tv/{tmdb_or_imdb_id}/{season}/{episode}
 *
 * CINEMA+ never downloads, stores or rehosts video files.
 */

export type NxshaMediaType = "movie" | "tv";

export interface NxshaMovieRef {
  type: "movie";
  /** TMDb ID (verified compatible: the docs' examples use TMDb IDs, e.g. movie 550). */
  id: number | string;
}

export interface NxshaTvRef {
  type: "tv";
  /** TMDb ID (verified compatible: the docs' examples use TMDb IDs, e.g. tv 1399). */
  id: number | string;
  /** Season number. 0 (TMDb "specials") is allowed. */
  season: number;
  /** Episode number, starting at 1. */
  episode: number;
}

export type NxshaMediaRef = NxshaMovieRef | NxshaTvRef;

export interface NxshaEmbedOptions {
  /** ?server= — exact server name from the documented Servers list. Auto-fallback stays on unless oneServer is set. */
  server?: string;
  /** ?one_server=true — lock playback to `server` only, disabling automatic node switching. */
  oneServer?: boolean;
  /** ?autoplay=true — attempt playback without the initial Play click. */
  autoplay?: boolean;
  /** ?muted=true — start native playback muted (best chance for autoplay). */
  muted?: boolean;
  /** ?fullscreen=true — request fullscreen on first click inside the player. */
  fullscreen?: boolean;
  /** ?autoplayNext=true — play immediately when Next Episode / an episode card is clicked. */
  autoplayNext?: boolean;
  /** ?sub= — force a subtitle track (ISO 639-1 code, e.g. "hi"). */
  sub?: string;
  /** ?lang= — attempt to bind the primary audio track (ISO 639-1 code, e.g. "en"). */
  lang?: string;
  /** ?color= — player accent: yellow | netflix | red | blue | purple | green | pink | orange | %23hex */
  color?: string;
  /** ?disable_dl_button=true — hide the download option in the player UI. */
  disableDlButton?: boolean;
  /** ?disable_app_ad=true — hide app branding from the player menu. */
  disableAppAd?: boolean;
  /** ?history=1 — opt in to watch-history callbacks (the SDK adds this automatically). */
  history?: boolean;
  /** ?parent_origin= — exact parent origin for callbacks (no path, no trailing slash, no wildcard). */
  parentOrigin?: string;
  /** ?history_id= — content correlation ID, up to 128 of [A-Za-z0-9_:.-]. Never a credential. */
  historyId?: string;
}

export const NXSHA_ORIGIN = "https://nxsha.space";
export const NXSHA_HISTORY_SDK_URL = "https://nxsha.space/embed-history.js";

/** Server names documented on nxsha.space/embed (used for ?server= priority selection). */
export const NXSHA_SERVERS: readonly string[] = [
  "Mahalala - [Multi-Lang]",
  "Multi-bill-[Multi-Lang]",
  "CastVid",
  "Nitro - [Multi-Lang]",
  "Icemango",
  "Aws",
  "Ply-[Multi-Lang]",
  "StremFx",
  "PureWave",
  "Vixo",
  "Multi-blue-[Multi-Lang]",
  "Stvvid",
  "OphmXuhd-[Multi-Lang]",
  "Zoko",
  "AnimeVid",
  "Hindi",
] as const;

/** Player accent colors documented on nxsha.space/embed. */
export const NXSHA_COLORS: readonly string[] = [
  "yellow",
  "netflix",
  "red",
  "blue",
  "purple",
  "green",
  "pink",
  "orange",
] as const;

const ISO_639_1 = /^[a-z]{2}$/;
const HISTORY_ID_RE = /^[A-Za-z0-9_:.-]{1,128}$/;
const MEDIA_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function normalizeId(id: number | string): string {
  const s = String(id ?? "").trim();
  if (!MEDIA_ID_RE.test(s)) {
    throw new Error(`Invalid Nxsha media id: ${JSON.stringify(id)}`);
  }
  return s;
}

function normalizeSeasonEpisode(season: number, episode: number): [string, string] {
  if (!Number.isInteger(season) || season < 0) {
    throw new Error(`Invalid season: ${season}`);
  }
  if (!Number.isInteger(episode) || episode < 1) {
    throw new Error(`Invalid episode: ${episode}`);
  }
  return [String(season), String(episode)];
}

/** Whether a media reference has every identifier Nxsha needs to build a playable embed URL. */
export function isPlayable(ref: NxshaMediaRef): boolean {
  try {
    buildNxshaPath(ref);
    return true;
  } catch {
    return false;
  }
}

/** `/embed/movie/{id}` or `/embed/tv/{id}/{season}/{episode}` */
export function buildNxshaPath(ref: NxshaMediaRef): string {
  const id = normalizeId(ref.id);
  if (ref.type === "movie") {
    return `/embed/movie/${id}`;
  }
  if (ref.type === "tv") {
    const [season, episode] = normalizeSeasonEpisode(ref.season, ref.episode);
    return `/embed/tv/${id}/${season}/${episode}`;
  }
  throw new Error(`Unsupported media type: ${(ref as { type: string }).type}`);
}

/** Stable, deterministic history correlation ID: `cinema-plus:movie:550` / `cinema-plus:tv:1399:1:2`. */
export function buildHistoryId(ref: NxshaMediaRef): string {
  const id = normalizeId(ref.id);
  const raw =
    ref.type === "movie"
      ? `cinema-plus:movie:${id}`
      : `cinema-plus:tv:${id}:${normalizeSeasonEpisode(ref.season, ref.episode).join(":")}`;
  if (!HISTORY_ID_RE.test(raw)) {
    throw new Error("Invalid Nxsha history id");
  }
  return raw;
}

/** Download page URL (hosted by Nxsha — we link to it, we never rehost media). */
export function buildNxshaDownloadUrl(ref: NxshaMediaRef): string {
  const id = normalizeId(ref.id);
  return ref.type === "movie"
    ? `${NXSHA_ORIGIN}/dl/movie/${id}`
    : `${NXSHA_ORIGIN}/dl/tv/${id}/${normalizeSeasonEpisode(ref.season, ref.episode).join("/")}`;
}

function appendOptions(query: URLSearchParams, options: NxshaEmbedOptions): void {
  if (options.server && options.server.trim()) {
    query.set("server", options.server.trim());
    if (options.oneServer) query.set("one_server", "true");
  }
  if (options.autoplay) query.set("autoplay", "true");
  if (options.muted) query.set("muted", "true");
  if (options.fullscreen) query.set("fullscreen", "true");
  if (options.autoplayNext) query.set("autoplayNext", "true");
  // Subtitle / language tags require valid ISO 639-1 codes — ignore anything else.
  if (options.sub && ISO_639_1.test(options.sub.toLowerCase())) {
    query.set("sub", options.sub.toLowerCase());
  }
  if (options.lang && ISO_639_1.test(options.lang.toLowerCase())) {
    query.set("lang", options.lang.toLowerCase());
  }
  if (options.color && options.color.trim()) {
    query.set("color", options.color.trim());
  }
  if (options.disableDlButton) query.set("disable_dl_button", "true");
  if (options.disableAppAd) query.set("disable_app_ad", "true");
  if (options.history) {
    query.set("history", "1");
    if (options.parentOrigin) query.set("parent_origin", options.parentOrigin);
    if (options.historyId) {
      if (!HISTORY_ID_RE.test(options.historyId)) {
        throw new Error("Invalid Nxsha history id");
      }
      query.set("history_id", options.historyId);
    }
  }
}

/**
 * Build a full Nxsha embed URL for an iframe `src`.
 * Pass `history`/`parentOrigin`/`historyId` only for raw postMessage integrations —
 * when using the NxshaHistory SDK it injects these itself.
 */
export function buildNxshaEmbedUrl(ref: NxshaMediaRef, options: NxshaEmbedOptions = {}): string {
  const path = buildNxshaPath(ref);
  const query = new URLSearchParams();
  appendOptions(query, options);
  const qs = query.toString();
  return `${NXSHA_ORIGIN}${path}${qs ? `?${qs}` : ""}`;
}

/**
 * Browser-level pop-up shield for the Nxsha player (Brave-style).
 *
 * The player is a cross-origin iframe, so its `window.open`/`target=_blank`
 * attempts cannot be intercepted from our document — but the browser's own
 * iframe sandbox can refuse to grant pop-up capability at all. The player
 * keeps everything it needs for playback (scripts, its own origin, forms,
 * fullscreen/PiP presentation, user-activated downloads) while:
 *
 *   - `allow-popups` is deliberately NOT granted → every pop-up/tab the
 *     player tries to open is silently blocked by the browser, playback
 *     continues unaffected (same mechanism Brave uses for embeds);
 *   - `allow-top-navigation` is NOT granted → the frame can never redirect
 *     our page;
 *   - `allow-popups-to-escape-sandbox` is NOT granted → nothing escapes.
 *
 * We never inject into or modify the iframe's own document.
 */
export const NXSHA_IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads";

export function mediaRefFromHistoryMedia(media: {
  type: string;
  id: string | number;
  season?: number;
  episode?: number;
}): NxshaMediaRef | null {
  if (media.type === "movie") return { type: "movie", id: media.id };
  if (
    media.type === "tv" &&
    typeof media.season === "number" &&
    typeof media.episode === "number"
  ) {
    return { type: "tv", id: media.id, season: media.season, episode: media.episode };
  }
  return null;
}

export function mediaRefsEqual(a: NxshaMediaRef, b: NxshaMediaRef): boolean {
  return buildHistoryId(a) === buildHistoryId(b);
}

/** Stable per-series (or per-movie) identity used by Continue Watching. */
export function seriesKeyOf(ref: NxshaMediaRef): string {
  return ref.type === "movie" ? `movie:${normalizeId(ref.id)}` : `tv:${normalizeId(ref.id)}`;
}

export interface SessionStamp {
  sessionId: string;
  sequence: number;
}

/**
 * Doc-recommended stale-event filter: "sessionId and increasing sequence help
 * discard stale events". Events from a NEW session always reset the stamp;
 * events from the current session must have a strictly increasing sequence.
 */
export function isNewerSessionEvent(prev: SessionStamp | null, event: SessionStamp): boolean {
  if (!event.sessionId || !Number.isFinite(event.sequence)) return false;
  if (!prev || prev.sessionId !== event.sessionId) return true;
  return event.sequence > prev.sequence;
}

export interface SavedProgressLike {
  ended: boolean;
  currentTime: number;
  duration: number;
}

/**
 * Resume-seek gate (stricter than the documented minimum).
 *
 * The docs resume when `!ended && duration - currentTime > 15`. In practice a
 * 15-second window still made finished-ish episodes "load at the ending", so
 * also refuse to resume within the final 5% of an episode: stopping at "the
 * very ending" now restarts the episode at 00:00 instead.
 */
export function isResumableProgress(saved: SavedProgressLike | null | undefined): boolean {
  if (!saved || saved.ended) return false;
  if (!Number.isFinite(saved.duration) || saved.duration <= 0) return false;
  if (!Number.isFinite(saved.currentTime)) return false;
  const remaining = saved.duration - saved.currentTime;
  return saved.currentTime > 5 && remaining > 30 && saved.currentTime < saved.duration * 0.95;
}

export type ProgressWriteAction = "store" | "hold" | "store-late" | "replace";

/**
 * Guard against one-shot stale writes (e.g. a buffered flush from the previous
 * episode arriving after an internal navigation and being labelled with the
 * new episode). An episode with no stored progress and no resume-seek this
 * session must start near 00:00, so the FIRST write above 30s is held until a
 * follow-up event confirms real playback at that position.
 */
export function decideProgressWrite(input: {
  hasStoredEntry: boolean;
  seekedThisSession: boolean;
  currentTime: number;
  heldTime: number | null;
}): ProgressWriteAction {
  if (input.hasStoredEntry || input.seekedThisSession) return "store";
  if (input.heldTime === null) return input.currentTime > 30 ? "hold" : "store";
  if (input.currentTime <= 30) return "replace"; // genuine fresh start — drop the held copy
  if (input.currentTime >= input.heldTime - 2) return "store-late"; // playback confirmed here
  return "replace"; // inconsistent — treat as a fresh start
}
