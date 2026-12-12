/**
 * MegaPlayProvider — CINEMA+'s provider for ANIME ONLY (anime movies, series
 * and episodes). Movies and TV series must never reach this module.
 *
 * API surface (all documented at https://megaplay.buzz/api and
 * https://anikotoapi.site/ — inspected 2026-12-12; shapes verified against
 * live responses; nothing here is invented):
 *
 *   Playback (embed-only; direct access is disabled by the provider):
 *     https://megaplay.buzz/stream/ani/{anilist-id}/{ep-num}/{sub|dub}
 *     https://megaplay.buzz/stream/mal/{mal-id}/{ep-num}/{sub|dub}
 *     https://megaplay.buzz/stream/s-2/{episode_embed_id}/{sub|dub}
 *
 *   Player events (postMessage to the parent page; string or object payloads):
 *     {event:"time", time:number, duration:number, percent:number}
 *     {event:"complete"}  {event:"error"}
 *     {type:"watching-log", currentTime:number, duration:number}
 *     — "In production, check event.origin matches your MegaPlay embed URL."
 *
 *   Catalog (Anikoto companion API, server-side only, 60 req/120 s):
 *     GET https://anikotoapi.site/recent-anime?page=&per_page=
 *     GET https://anikotoapi.site/series/{id}
 *     → data.anime {..., mal_id, ani_id, terms_by_type} +
 *       data.episodes[{number, episode_embed_id, embed_url:{sub?, dub?}}]
 *
 *   ID resolution for websites that are not HiAnime-based ("No problem — you
 *   can still access our server videos by MAL or AniList"): the IDs come from
 *   AniList GraphQL (see src/lib/anilist.ts).
 *
 * Documented limitations kept honest:
 *   - "not every show is synced or mapped to MAL and AniList IDs yet" — an
 *     unmapped title errors in the UI; it never falls back to another provider.
 *   - The documented API exposes no seek / start-at parameter, so anime cannot
 *     be resumed at a saved timestamp (progress tracking itself works fully).
 */

import {
  ProviderCapabilityError,
  ProviderIsolationError,
  type ContentCategory,
  type PlaybackDescriptor,
} from "./types";

export const MEGAPLAY_PROVIDER_NAME = "MegaPlayProvider";
export const MEGAPLAY_ORIGIN = "https://megaplay.buzz";
export const ANIKOTO_API_BASE = "https://anikotoapi.site";
export const MEGAPLAY_CATEGORIES: readonly ContentCategory[] = ["anime"];

export type MegaPlayLanguage = "sub" | "dub";

// MEGAPLAY NOTE (2026-12-12): MegaPlay's embed must NOT carry a sandbox
// attribute at all. Their documented embed example (https://megaplay.buzz/api)
// is a bare <iframe … allowfullscreen>, and the player detects any sandbox and
// refuses to run ("Opss! Sandboxed our player is not allowed. Remove sandbox to
// use it.") — no combination of sandbox values is permitted. Fullscreen,
// autoplay and picture-in-picture are granted via the separate `allow`
// Permissions-Policy attribute instead. The integration stays restricted to the
// trusted MegaPlay origin: the src is built only by the helpers below (fixed
// https://megaplay.buzz base) and player messages are accepted only from that
// origin (parseMegaPlayMessage). NXSHA's iframe keeps its own sandbox.
export const MEGAPLAY_IFRAME_ALLOW = "autoplay; fullscreen; encrypted-media; picture-in-picture";

function assertMegaPlayCategory(category: ContentCategory): void {
  if (category !== "anime") {
    throw new ProviderIsolationError(MEGAPLAY_PROVIDER_NAME, category);
  }
}

function assertLanguage(language: string): MegaPlayLanguage {
  if (language !== "sub" && language !== "dub") {
    throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `language "${language}" (documented: sub|dub)`);
  }
  return language;
}

/* ------------------------------------------------------------------ */
/* Documented embed URL builders                                        */
/* ------------------------------------------------------------------ */

export function buildAniListStreamUrl(anilistId: number, episode: number, language: MegaPlayLanguage): string {
  if (!Number.isInteger(anilistId) || anilistId <= 0) throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `AniList id ${anilistId}`);
  if (!Number.isInteger(episode) || episode < 1) throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `episode ${episode}`);
  return `${MEGAPLAY_ORIGIN}/stream/ani/${anilistId}/${episode}/${assertLanguage(language)}`;
}

export function buildMalStreamUrl(malId: number, episode: number, language: MegaPlayLanguage): string {
  if (!Number.isInteger(malId) || malId <= 0) throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `MAL id ${malId}`);
  if (!Number.isInteger(episode) || episode < 1) throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `episode ${episode}`);
  return `${MEGAPLAY_ORIGIN}/stream/mal/${malId}/${episode}/${assertLanguage(language)}`;
}

export function buildCatalogStreamUrl(episodeEmbedId: string, language: MegaPlayLanguage): string {
  if (!/^[\w-]{1,128}$/.test(episodeEmbedId)) {
    throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `episode embed id "${episodeEmbedId}"`);
  }
  return `${MEGAPLAY_ORIGIN}/stream/s-2/${episodeEmbedId}/${assertLanguage(language)}`;
}

/* ------------------------------------------------------------------ */
/* Documented player events (postMessage)                               */
/* ------------------------------------------------------------------ */

export type MegaPlayEvent =
  | { kind: "time"; time: number; duration: number; percent: number }
  | { kind: "watching-log"; currentTime: number; duration: number }
  | { kind: "complete" }
  | { kind: "error" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Parse one `message` event from the MegaPlay embed. Accepts the documented
 * string-JSON or object payloads, rejects anything else, and requires the
 * documented origin check. Returns null for anything not in the docs.
 */
export function parseMegaPlayMessage(raw: unknown, origin: string): MegaPlayEvent | null {
  if (origin !== MEGAPLAY_ORIGIN) return null;
  let data: unknown = raw;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!isRecord(data)) return null;

  if (data.type === "watching-log") {
    if (typeof data.currentTime === "number" && typeof data.duration === "number") {
      return { kind: "watching-log", currentTime: data.currentTime, duration: data.duration };
    }
    return null;
  }
  if (data.event === "time") {
    if (typeof data.time === "number" && typeof data.duration === "number") {
      const percent =
        typeof data.percent === "number"
          ? data.percent
          : data.duration > 0
            ? data.time / data.duration
            : 0;
      return { kind: "time", time: data.time, duration: data.duration, percent };
    }
    return null;
  }
  if (data.event === "complete") return { kind: "complete" };
  if (data.event === "error") return { kind: "error" };
  return null;
}

/* ------------------------------------------------------------------ */
/* Anikoto catalog (documented companion API)                           */
/* ------------------------------------------------------------------ */

export interface AnikotoEpisode {
  number: number;
  episode_embed_id: string;
  embed_url: { sub?: string; dub?: string };
  title?: string;
}

export interface AnikotoSeries {
  id: number;
  title: string;
  mal_id: string | null;
  ani_id: string | null;
  poster: string | null;
  year: number | null;
  episodes: string | null;
  type: string | null;
  genres: string[];
}

interface AnikotoSeriesResponse {
  ok?: boolean;
  data?: {
    anime?: Record<string, unknown>;
    episodes?: Array<Record<string, unknown>>;
  };
  error?: string;
}

/** GET /recent-anime — documented listing (rows carry mal_id/ani_id). */
export async function fetchRecentAnime(page = 1, perPage = 20): Promise<{ series: AnikotoSeries[]; total: number }> {
  const url = `${ANIKOTO_API_BASE}/recent-anime?page=${page}&per_page=${Math.min(100, Math.max(1, perPage))}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `Anikoto responded ${res.status}`);
  const json = (await res.json()) as {
    ok?: boolean;
    data?: Array<Record<string, unknown>>;
    pagination?: { total?: number };
  };
  if (!json.ok || !Array.isArray(json.data)) {
    throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, "unexpected Anikoto listing shape");
  }
  return {
    series: json.data.map(mapAnikotoRow),
    total: json.pagination?.total ?? json.data.length,
  };
}

/** GET /series/{id} — documented series + per-episode embed ids/URLs. */
export async function fetchAnikotoSeries(id: number): Promise<{ series: AnikotoSeries; episodes: AnikotoEpisode[] }> {
  const res = await fetch(`${ANIKOTO_API_BASE}/series/${id}`, { cache: "no-store" });
  if (!res.ok) throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, `Anikoto responded ${res.status}`);
  const json = (await res.json()) as AnikotoSeriesResponse;
  if (!json.ok || !json.data?.anime) {
    throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, json.error ?? "series not found");
  }
  return {
    series: mapAnikotoRow(json.data.anime),
    episodes: (json.data.episodes ?? []).map(mapAnikotoEpisode),
  };
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length ? value : null;
}

/** Map one documented Anikoto row to the app's provider model. */
export function mapAnikotoRow(row: Record<string, unknown>): AnikotoSeries {
  const terms = isRecord(row.terms_by_type) ? row.terms_by_type : {};
  const genres = Array.isArray(terms.genre) ? terms.genre.filter((g): g is string => typeof g === "string") : [];
  const typeList = Array.isArray(terms.type) ? terms.type.filter((t): t is string => typeof t === "string") : [];
  return {
    id: Number(row.id),
    title: str(row.title) ?? String(row.id),
    mal_id: str(row.mal_id),
    ani_id: str(row.ani_id),
    poster: str(row.poster),
    year: typeof row.year === "number" ? row.year : null,
    episodes: str(row.episodes),
    type: typeList[0] ?? null,
    genres,
  };
}

/** Map one documented Anikoto episode row (episode_embed_id + embed_url.sub/dub). */
export function mapAnikotoEpisode(row: Record<string, unknown>): AnikotoEpisode {
  const embedUrl = isRecord(row.embed_url) ? row.embed_url : {};
  return {
    number: Number(row.number),
    episode_embed_id: String(row.episode_embed_id ?? ""),
    embed_url: { sub: str(embedUrl.sub) ?? undefined, dub: str(embedUrl.dub) ?? undefined },
    title: str(row.title) ?? undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Provider object                                                      */
/* ------------------------------------------------------------------ */

export const MegaPlayProvider = {
  name: MEGAPLAY_PROVIDER_NAME,
  categories: MEGAPLAY_CATEGORIES,
  origin: MEGAPLAY_ORIGIN,
  /** Never sandbox this iframe — the provider refuses sandboxed frames. */
  iframeSandbox: null,
  iframeAllow: MEGAPLAY_IFRAME_ALLOW,

  assertCategory: assertMegaPlayCategory,

  playback(resolved: { anilistId: number | null; idMal: number | null; episode: number; matchedTitle: string | null }): PlaybackDescriptor {
    return { provider: "megaplay", ...resolved };
  },

  buildEmbedUrl(
    resolved: { anilistId: number | null; idMal: number | null; episode: number },
    language: MegaPlayLanguage,
    variant: "ani" | "mal" = "ani",
  ): string {
    if (variant === "mal" && resolved.idMal) return buildMalStreamUrl(resolved.idMal, resolved.episode, language);
    if (resolved.anilistId) return buildAniListStreamUrl(resolved.anilistId, resolved.episode, language);
    if (resolved.idMal) return buildMalStreamUrl(resolved.idMal, resolved.episode, language);
    throw new ProviderCapabilityError(MEGAPLAY_PROVIDER_NAME, "no MAL/AniList id resolved for this title");
  },

  parseEvent: parseMegaPlayMessage,
  fetchRecentAnime,
  fetchAnikotoSeries,
} as const;
