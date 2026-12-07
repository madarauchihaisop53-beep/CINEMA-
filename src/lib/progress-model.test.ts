import { describe, it, expect, beforeEach } from "vitest";
import {
  saveProgress,
  getProgress,
  getContinueWatching,
  getRecentlyWatched,
  removeProgress,
  progressKey,
  computeContinueWatching,
  migrateProgressModel,
  getRawProgress,
  getRawActive,
} from "@/lib/storage";
import { isNewerSessionEvent, seriesKeyOf, mediaRefsEqual } from "@/lib/nxsha";

// Minimal localStorage stub for node (same pattern as storage.test.ts).
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
    dispatchEvent: () => true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
});

function tvEntry(season: number, episode: number, percent: number, currentTime: number, updatedAt: number) {
  return saveProgress({
    mediaType: "tv",
    id: 1399,
    season,
    episode,
    title: "Game of Thrones",
    posterPath: null,
    backdropPath: null,
    currentTime,
    duration: 3600,
    percent,
    paused: true,
    ended: false,
    updatedAt,
  });
}

describe("Continue Watching: one active entry per series", () => {
  it("replaces the previous episode when another episode starts", () => {
    tvEntry(1, 1, 40, 1440, 1000);
    tvEntry(1, 2, 10, 360, 2000);
    const cw = getContinueWatching();
    expect(cw).toHaveLength(1);
    expect(cw[0].season).toBe(1);
    expect(cw[0].episode).toBe(2);
  });

  it("works when skipping episodes (e.g. 1 -> 5)", () => {
    tvEntry(1, 1, 40, 1440, 1000);
    tvEntry(1, 5, 25, 900, 3000);
    const cw = getContinueWatching();
    expect(cw).toHaveLength(1);
    expect(cw[0].episode).toBe(5);
  });

  it("keeps each episode's own progress intact for intentional resume", () => {
    tvEntry(1, 1, 40, 1440, 1000);
    tvEntry(1, 2, 10, 360, 2000);
    // ep1's own progress is preserved even though ep2 is active
    const ep1 = getProgress(progressKey({ type: "tv", id: 1399, season: 1, episode: 1 }));
    expect(ep1?.percent).toBe(40);
    expect(ep1?.currentTime).toBe(1440);
    const ep2 = getProgress(progressKey({ type: "tv", id: 1399, season: 1, episode: 2 }));
    expect(ep2?.percent).toBe(10);
    expect(ep2?.currentTime).toBe(360);
  });

  it("never applies one episode's progress to another (stable episode identity)", () => {
    tvEntry(1, 1, 40, 1440, 1000);
    const k1 = progressKey({ type: "tv", id: 1399, season: 1, episode: 1 });
    const k2 = progressKey({ type: "tv", id: 1399, season: 1, episode: 2 });
    expect(k1).not.toBe(k2);
    expect(getProgress(k2)).toBeNull();
  });

  it("keeps movies independent from TV series", () => {
    tvEntry(1, 1, 40, 1440, 1000);
    saveProgress({
      mediaType: "movie",
      id: 550,
      title: "Fight Club",
      posterPath: null,
      backdropPath: null,
      currentTime: 500,
      duration: 8400,
      percent: 6,
      paused: true,
      ended: false,
      updatedAt: 5000,
    });
    const cw = getContinueWatching();
    expect(cw).toHaveLength(2); // one for the show, one for the movie
    expect(cw.map((e) => e.mediaType).sort()).toEqual(["movie", "tv"]);
  });

  it("migrates legacy multi-episode duplicates to one active entry without deleting history", () => {
    // Legacy data: two episodes stored directly, no active pointers.
    tvEntry(1, 1, 40, 1440, 1000);
    tvEntry(1, 2, 10, 360, 2000);
    store.delete("cinema-plus:active"); // simulate pre-upgrade state
    const cw = getContinueWatching();
    expect(cw).toHaveLength(1);
    expect(cw[0].episode).toBe(2); // most recent wins
    // both entries still exist in the map (no history deleted)
    expect(getProgress(progressKey({ type: "tv", id: 1399, season: 1, episode: 1 }))).not.toBeNull();
    expect(getProgress(progressKey({ type: "tv", id: 1399, season: 1, episode: 2 }))).not.toBeNull();
  });

  it("prunes never-played noise entries only", () => {
    saveProgress({
      mediaType: "tv",
      id: 777,
      season: 1,
      episode: 3,
      title: "Noise",
      posterPath: null,
      backdropPath: null,
      currentTime: 0,
      duration: 0,
      percent: 0,
      paused: true,
      ended: false,
      updatedAt: 9000,
    });
    tvEntry(1, 1, 40, 1440, 1000);
    migrateProgressModel();
    expect(getProgress(progressKey({ type: "tv", id: 777, season: 1, episode: 3 }))).toBeNull();
    expect(getProgress(progressKey({ type: "tv", id: 1399, season: 1, episode: 1 }))).not.toBeNull();
  });

  it("repoints the series when the active episode is removed", () => {
    tvEntry(1, 1, 40, 1440, 1000);
    tvEntry(1, 2, 10, 360, 2000);
    removeProgress(progressKey({ type: "tv", id: 1399, season: 1, episode: 2 }));
    const cw = getContinueWatching();
    expect(cw).toHaveLength(1);
    expect(cw[0].episode).toBe(1);
  });

  it("hides finished episodes from Continue Watching but keeps them in history", () => {
    const e = tvEntry(1, 1, 100, 3600, 1000);
    saveProgress({ ...e, ended: true, percent: 100, updatedAt: 1100 });
    expect(getContinueWatching()).toHaveLength(0);
    expect(getRecentlyWatched().length).toBeGreaterThanOrEqual(1);
  });

  it("computeContinueWatching is pure (no storage writes)", () => {
    const before = getRawProgress() + getRawActive();
    computeContinueWatching({}, {});
    expect(getRawProgress() + getRawActive()).toBe(before);
  });
});

describe("auto-next session stamps (stale/duplicate event filter)", () => {
  it("accepts the first event of a new session", () => {
    expect(isNewerSessionEvent(null, { sessionId: "s1", sequence: 1 })).toBe(true);
  });

  it("accepts increasing sequences and rejects stale ones in the same session", () => {
    const prev = { sessionId: "s1", sequence: 4 };
    expect(isNewerSessionEvent(prev, { sessionId: "s1", sequence: 5 })).toBe(true);
    expect(isNewerSessionEvent(prev, { sessionId: "s1", sequence: 4 })).toBe(false);
    expect(isNewerSessionEvent(prev, { sessionId: "s1", sequence: 2 })).toBe(false);
  });

  it("accepts the first event of a new session even with a lower sequence", () => {
    const prev = { sessionId: "s1", sequence: 9 };
    expect(isNewerSessionEvent(prev, { sessionId: "s2", sequence: 1 })).toBe(true);
  });

  it("rejects malformed stamps", () => {
    expect(isNewerSessionEvent(null, { sessionId: "", sequence: 1 })).toBe(false);
    expect(isNewerSessionEvent(null, { sessionId: "s", sequence: NaN })).toBe(false);
  });

  it("series identity is stable and episode-specific", () => {
    expect(seriesKeyOf({ type: "tv", id: 1399, season: 1, episode: 1 })).toBe("tv:1399");
    expect(seriesKeyOf({ type: "movie", id: 550 })).toBe("movie:550");
    expect(mediaRefsEqual(
      { type: "tv", id: "1399", season: 1, episode: 2 },
      { type: "tv", id: 1399, season: 1, episode: 2 },
    )).toBe(true);
    expect(mediaRefsEqual(
      { type: "tv", id: 1399, season: 1, episode: 1 },
      { type: "tv", id: 1399, season: 1, episode: 2 },
    )).toBe(false);
  });
});
