/**
 * CINEMA+ — local-first library storage (watchlist, playback progress, recents, player settings).
 *
 * No accounts: everything lives in `localStorage` on the device.
 * Playback progress is ONLY written from real Nxsha watch-history callbacks
 * (never estimated from time spent with an iframe open).
 */

import type { NxshaMediaRef } from "./nxsha";

export type LibraryMediaType = "movie" | "tv";

export interface WatchlistItem {
  id: number;
  mediaType: LibraryMediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  year?: string;
  genreIds?: number[];
  /** Set by the storage layer on insert. */
  addedAt?: number;
}

export interface ProgressEntry {
  /** `movie:550` or `tv:1399:1:2` */
  key: string;
  mediaType: LibraryMediaType;
  id: number;
  season?: number;
  episode?: number;
  /** Show or movie title. */
  title: string;
  /** Episode name, when applicable. */
  episodeTitle?: string;
  posterPath: string | null;
  backdropPath: string | null;
  currentTime: number;
  duration: number;
  percent: number;
  paused: boolean;
  ended: boolean;
  updatedAt: number;
}

export interface PlayerSettings {
  autoplay: boolean;
  muted: boolean;
  fullscreen: boolean;
  autoplayNext: boolean;
  /** ISO 639-1 subtitle code, "" = player default. */
  sub: string;
  /** ISO 639-1 audio code, "" = player default. */
  lang: string;
  /** Nxsha player accent color. */
  color: string;
  /** Nxsha server name, "" = auto. */
  server: string;
  oneServer: boolean;
  disableDlButton: boolean;
  disableAppAd: boolean;
}

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  autoplay: false,
  muted: false,
  fullscreen: false,
  autoplayNext: true,
  sub: "",
  lang: "",
  color: "yellow",
  server: "",
  oneServer: false,
  // Ad-free, distraction-free playback by default (documented Nxsha params).
  disableDlButton: true,
  disableAppAd: true,
};

const KEYS = {
  watchlist: "cinema-plus:watchlist",
  progress: "cinema-plus:progress",
  settings: "cinema-plus:player-settings",
  privacy: "cinema-plus:privacy-shield",
} as const;

/** Cross-component notification (storage events only fire across tabs). */
export const LIBRARY_CHANGED_EVENT = "cinema-plus:library-changed";

/* ---------------------------- Privacy shield ---------------------------- */

/**
 * Privacy Shield preference. ON by default — including for first-time
 * visitors (only an explicit "off" turns it off).
 */
export function getPrivacyShieldEnabled(): boolean {
  return (storage()?.getItem(KEYS.privacy) ?? "on") !== "off";
}

export function setPrivacyShieldEnabled(enabled: boolean): void {
  storage()?.setItem(KEYS.privacy, enabled ? "on" : "off");
  notify();
}

export function progressKey(ref: NxshaMediaRef): string {
  return ref.type === "movie" ? `movie:${ref.id}` : `tv:${ref.id}:${ref.season}:${ref.episode}`;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

function storage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function notify(): void {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(LIBRARY_CHANGED_EVENT));
    }
  } catch {
    /* ignore */
  }
}

/** Raw serialized snapshots for `useSyncExternalStore` (stable primitives). */
export function getRawWatchlist(): string {
  return storage()?.getItem(KEYS.watchlist) ?? "";
}
export function getRawProgress(): string {
  return storage()?.getItem(KEYS.progress) ?? "";
}
export function getRawSettings(): string {
  return storage()?.getItem(KEYS.settings) ?? "";
}

/* ------------------------------- Watchlist ------------------------------- */

export function getWatchlist(): WatchlistItem[] {
  const items = safeParse<WatchlistItem[]>(storage()?.getItem(KEYS.watchlist) ?? null, []);
  return Array.isArray(items) ? items.filter((i) => i && typeof i.id === "number") : [];
}

export function setWatchlist(items: WatchlistItem[]): void {
  storage()?.setItem(KEYS.watchlist, JSON.stringify(items));
  notify();
}

export function inWatchlist(id: number, mediaType: LibraryMediaType): boolean {
  return getWatchlist().some((i) => i.id === id && i.mediaType === mediaType);
}

export function toggleWatchlist(item: WatchlistItem): boolean {
  const list = getWatchlist();
  const idx = list.findIndex((i) => i.id === item.id && i.mediaType === item.mediaType);
  if (idx >= 0) {
    list.splice(idx, 1);
    setWatchlist(list);
    return false;
  }
  setWatchlist([{ ...item, addedAt: Date.now() }, ...list]);
  return true;
}

/* -------------------------------- Progress ------------------------------- */

type ProgressMap = Record<string, ProgressEntry>;

function getProgressMap(): ProgressMap {
  const map = safeParse<ProgressMap>(storage()?.getItem(KEYS.progress) ?? null, {});
  return map && typeof map === "object" && !Array.isArray(map) ? map : {};
}

export function getProgress(key: string): ProgressEntry | null {
  return getProgressMap()[key] ?? null;
}

export function getProgressForRef(ref: NxshaMediaRef): ProgressEntry | null {
  return getProgress(progressKey(ref));
}

/** Store real playback data from Nxsha history callbacks. Returns the stored entry. */
export function saveProgress(entry: Omit<ProgressEntry, "key"> & { key?: string }): ProgressEntry {
  const key =
    entry.key ??
    progressKey(
      entry.mediaType === "movie"
        ? { type: "movie", id: entry.id }
        : { type: "tv", id: entry.id, season: entry.season ?? 1, episode: entry.episode ?? 1 },
    );
  const stored: ProgressEntry = {
    ...entry,
    key,
    updatedAt: entry.updatedAt || Date.now(),
    percent: clampPercent(entry.percent),
    currentTime: Math.max(0, entry.currentTime || 0),
    duration: Math.max(0, entry.duration || 0),
  };
  const map = getProgressMap();
  map[key] = stored;
  storage()?.setItem(KEYS.progress, JSON.stringify(map));
  notify();
  return stored;
}

export function removeProgress(key: string): void {
  const map = getProgressMap();
  if (key in map) {
    delete map[key];
    storage()?.setItem(KEYS.progress, JSON.stringify(map));
    notify();
  }
}

function clampPercent(p: number): number {
  if (!Number.isFinite(p)) return 0;
  return Math.min(100, Math.max(0, Math.round(p * 10) / 10));
}

export function allProgress(): ProgressEntry[] {
  return Object.values(getProgressMap()).sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Continue Watching: partially watched, not finished.
 * Only entries produced by real playback callbacks appear here.
 */
export function getContinueWatching(): ProgressEntry[] {
  return allProgress().filter((e) => !e.ended && e.percent > 2 && e.percent < 95);
}

/** Recently Watched: everything with recorded playback, newest first. */
export function getRecentlyWatched(): ProgressEntry[] {
  return allProgress().filter((e) => e.percent > 0 || e.ended);
}

/** Latest progress recorded for a show (any season/episode). */
export function getLatestForShow(tvId: number): ProgressEntry | null {
  const entries = allProgress().filter((e) => e.mediaType === "tv" && e.id === tvId);
  return entries[0] ?? null;
}

/* ------------------------------ Player settings --------------------------- */

export function getPlayerSettings(): PlayerSettings {
  const raw = safeParse<Partial<PlayerSettings>>(
    storage()?.getItem(KEYS.settings) ?? null,
    {},
  );
  return { ...DEFAULT_PLAYER_SETTINGS, ...raw };
}

export function savePlayerSettings(patch: Partial<PlayerSettings>): PlayerSettings {
  const next = { ...getPlayerSettings(), ...patch };
  storage()?.setItem(KEYS.settings, JSON.stringify(next));
  notify();
  return next;
}
