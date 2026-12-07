"use client";

/**
 * React bindings for the localStorage library (watchlist + playback progress).
 * Uses `useSyncExternalStore` so components stay in sync across tabs/components
 * without effects or hydration mismatches.
 */

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  LIBRARY_CHANGED_EVENT,
  WatchlistItem,
  ProgressEntry,
  PlayerSettings,
  getRawWatchlist,
  getRawProgress,
  getRawSettings,
  getRawActive,
  toggleWatchlist as toggleWatchlistStorage,
  progressKey,
  getPlayerSettings,
  savePlayerSettings,
  computeContinueWatching,
} from "@/lib/storage";
import type { NxshaMediaRef } from "@/lib/nxsha";

function subscribeLibrary(onStoreChange: () => void): () => void {
  window.addEventListener(LIBRARY_CHANGED_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(LIBRARY_CHANGED_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

const emptyList: WatchlistItem[] = [];
const emptyProgress: Record<string, ProgressEntry> = {};
const noEntry: ProgressEntry | null = null;

function useStoredRaw(reader: () => string): string {
  return useSyncExternalStore(subscribeLibrary, reader, () => "");
}

function parseWatchlist(raw: string): WatchlistItem[] {
  if (!raw) return emptyList;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : emptyList;
  } catch {
    return emptyList;
  }
}

function parseProgress(raw: string): Record<string, ProgressEntry> {
  if (!raw) return emptyProgress;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, ProgressEntry>)
      : emptyProgress;
  } catch {
    return emptyProgress;
  }
}

function byRecencyDesc(a: ProgressEntry, b: ProgressEntry): number {
  return b.updatedAt - a.updatedAt;
}

export function useWatchlist(): WatchlistItem[] {
  const raw = useStoredRaw(getRawWatchlist);
  return useMemo(() => parseWatchlist(raw), [raw]);
}

export function useIsInWatchlist(id: number, mediaType: "movie" | "tv"): [boolean, () => void] {
  const list = useWatchlist();
  const inList = useMemo(
    () => list.some((i) => i.id === id && i.mediaType === mediaType),
    [list, id, mediaType],
  );
  const toggle = useCallback(() => {
    toggleWatchlistStorage({
      id,
      mediaType,
      title: "",
      posterPath: null,
      backdropPath: null,
      voteAverage: 0,
    });
  }, [id, mediaType]);
  return [inList, toggle];
}

/** Toggle with full metadata so library pages can render rich cards. */
export function useWatchlistToggle(item: WatchlistItem | null) {
  const list = useWatchlist();
  const inList = useMemo(
    () => (item ? list.some((i) => i.id === item.id && i.mediaType === item.mediaType) : false),
    [list, item],
  );
  const toggle = useCallback(() => {
    if (!item) return;
    toggleWatchlistStorage(item);
  }, [item]);
  return { inList, toggle, enabled: !!item };
}

function useProgressMap(): Record<string, ProgressEntry> {
  const raw = useStoredRaw(getRawProgress);
  return useMemo(() => parseProgress(raw), [raw]);
}

function parseActive(raw: string): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function useContinueWatching(): ProgressEntry[] {
  const rawProgress = useStoredRaw(getRawProgress);
  const rawActive = useStoredRaw(getRawActive);
  return useMemo(
    () => computeContinueWatching(parseProgress(rawProgress), parseActive(rawActive)),
    [rawProgress, rawActive],
  );
}

export function useRecentlyWatched(): ProgressEntry[] {
  const map = useProgressMap();
  return useMemo(
    () => Object.values(map).filter((e) => e && (e.percent > 0 || e.ended)).sort(byRecencyDesc),
    [map],
  );
}

export function useProgressFor(ref: NxshaMediaRef | null): ProgressEntry | null {
  const map = useProgressMap();
  return useMemo(() => (ref ? (map[progressKey(ref)] ?? noEntry) : noEntry), [map, ref]);
}

/** Latest recorded progress for a TV show (any episode) — drives the Resume button. */
export function useLatestForShow(tvId: number): ProgressEntry | null {
  const map = useProgressMap();
  return useMemo(
    () =>
      Object.values(map)
        .filter((e) => e && e.mediaType === "tv" && e.id === tvId)
        .sort(byRecencyDesc)[0] ?? noEntry,
    [map, tvId],
  );
}

export function usePlayerSettings(): [PlayerSettings, (patch: Partial<PlayerSettings>) => void] {
  const raw = useStoredRaw(getRawSettings);
  const settings = useMemo(() => {
    const base = getPlayerSettings();
    if (!raw) return base;
    try {
      return { ...base, ...(JSON.parse(raw) as Partial<PlayerSettings>) };
    } catch {
      return base;
    }
  }, [raw]);
  const update = useCallback((patch: Partial<PlayerSettings>) => {
    savePlayerSettings(patch);
  }, []);
  return [settings, update];
}
