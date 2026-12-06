import { describe, it, expect, beforeEach } from "vitest";
import {
  progressKey,
  saveProgress,
  getProgress,
  getContinueWatching,
  getRecentlyWatched,
  getLatestForShow,
  removeProgress,
  toggleWatchlist,
  getWatchlist,
  inWatchlist,
  getPlayerSettings,
  savePlayerSettings,
  DEFAULT_PLAYER_SETTINGS,
} from "@/lib/storage";

// Minimal localStorage stub for node.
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

function makeEntry(overrides: Partial<Parameters<typeof saveProgress>[0]> = {}) {
  return {
    mediaType: "movie" as const,
    id: 550,
    title: "Fight Club",
    posterPath: "/p.jpg",
    backdropPath: "/b.jpg",
    currentTime: 600,
    duration: 2400,
    percent: 25,
    paused: false,
    ended: false,
    updatedAt: 1000,
    ...overrides,
  };
}

describe("progress storage", () => {
  it("keys movie and TV entries by identity", () => {
    expect(progressKey({ type: "movie", id: 550 })).toBe("movie:550");
    expect(progressKey({ type: "tv", id: 1399, season: 2, episode: 3 })).toBe("tv:1399:2:3");
  });

  it("saves and reads real playback progress", () => {
    saveProgress(makeEntry());
    const p = getProgress("movie:550");
    expect(p?.percent).toBe(25);
    expect(p?.currentTime).toBe(600);
  });

  it("continue watching includes partial entries only", () => {
    saveProgress(makeEntry({ key: "movie:1", id: 1, percent: 40, ended: false }));
    saveProgress(makeEntry({ key: "movie:2", id: 2, percent: 96, ended: false }));
    saveProgress(makeEntry({ key: "movie:3", id: 3, percent: 80, ended: true }));
    saveProgress(makeEntry({ key: "movie:4", id: 4, percent: 1, ended: false }));

    const cont = getContinueWatching().map((e) => e.id);
    expect(cont).toEqual([1]);
  });

  it("recently watched is ordered by recency", () => {
    saveProgress(makeEntry({ key: "movie:1", id: 1, updatedAt: 100 }));
    saveProgress(makeEntry({ key: "movie:2", id: 2, updatedAt: 300 }));
    saveProgress(makeEntry({ key: "movie:3", id: 3, updatedAt: 200 }));
    expect(getRecentlyWatched().map((e) => e.id)).toEqual([2, 3, 1]);
  });

  it("finds the latest episode of a show", () => {
    saveProgress(
      makeEntry({ key: "tv:9:1:1", mediaType: "tv", id: 9, season: 1, episode: 1, updatedAt: 100 }),
    );
    saveProgress(
      makeEntry({ key: "tv:9:1:2", mediaType: "tv", id: 9, season: 1, episode: 2, updatedAt: 500 }),
    );
    expect(getLatestForShow(9)?.episode).toBe(2);
  });

  it("removes entries", () => {
    saveProgress(makeEntry());
    removeProgress("movie:550");
    expect(getProgress("movie:550")).toBeNull();
  });

  it("clamps percent to 0-100", () => {
    saveProgress(makeEntry({ percent: 250 }));
    expect(getProgress("movie:550")?.percent).toBe(100);
    saveProgress(makeEntry({ percent: -4 }));
    expect(getProgress("movie:550")?.percent).toBe(0);
  });
});

describe("watchlist", () => {
  it("toggles items in and out", () => {
    const item = {
      id: 550,
      mediaType: "movie" as const,
      title: "Fight Club",
      posterPath: "/p.jpg",
      backdropPath: null,
      voteAverage: 8.4,
    };
    expect(toggleWatchlist(item)).toBe(true);
    expect(inWatchlist(550, "movie")).toBe(true);
    expect(getWatchlist()[0].title).toBe("Fight Club");
    expect(toggleWatchlist(item)).toBe(false);
    expect(inWatchlist(550, "movie")).toBe(false);
  });
});

describe("player settings", () => {
  it("merges saved settings over defaults", () => {
    expect(getPlayerSettings()).toEqual(DEFAULT_PLAYER_SETTINGS);
    const next = savePlayerSettings({ color: "netflix", autoplayNext: true });
    expect(next.color).toBe("netflix");
    expect(getPlayerSettings().color).toBe("netflix");
    expect(getPlayerSettings().autoplay).toBe(false);
  });
});
