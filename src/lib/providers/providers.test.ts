import { describe, expect, it } from "vitest";
import {
  categorizeTitle,
  providerFor,
  providerNameFor,
} from "@/lib/providers/router";
import { NxshaProvider, NXSHA_CATEGORIES } from "@/lib/providers/nxsha-provider";
import {
  MegaPlayProvider,
  MEGAPLAY_CATEGORIES,
  MEGAPLAY_ORIGIN,
  buildAniListStreamUrl,
  buildMalStreamUrl,
  buildCatalogStreamUrl,
  parseMegaPlayMessage,
  mapAnikotoRow,
  mapAnikotoEpisode,
} from "@/lib/providers/megaplay-provider";
import {
  ProviderCapabilityError,
  ProviderIsolationError,
} from "@/lib/providers/types";
import {
  normalizeTitle,
  titleSimilarity,
  pickBestRoot,
  buildSeriesChain,
  planSeasonSpans,
  mapEpisodeToEntry,
  type AniListEntry,
} from "@/lib/anilist";

const entry = (over: Partial<AniListEntry> & { id: number }): AniListEntry => ({
  idMal: null,
  format: "TV",
  episodes: 12,
  startDate: { year: 2020 },
  title: { romaji: `Entry ${over.id}`, english: null, native: null },
  synonyms: [],
  ...over,
});

describe("content routing (strict provider separation)", () => {
  it("classifies anime exactly like the Anime category: Animation + Japanese", () => {
    expect(categorizeTitle({ mediaType: "tv", genres: [{ id: 16 }], originalLanguage: "ja" })).toBe("anime");
    expect(categorizeTitle({ mediaType: "movie", genres: [{ id: 16 }, { id: 12 }], originalLanguage: "ja" })).toBe("anime");
    // Western animation is TV/movie, not anime → NXSHA
    expect(categorizeTitle({ mediaType: "tv", genres: [{ id: 16 }], originalLanguage: "en" })).toBe("tv");
    // Japanese live-action is not anime → NXSHA
    expect(categorizeTitle({ mediaType: "movie", genres: [{ id: 18 }], originalLanguage: "ja" })).toBe("movie");
    expect(categorizeTitle({ mediaType: "tv", genres: [], originalLanguage: "ja" })).toBe("tv");
  });

  it("routes each category to exactly one provider", () => {
    expect(providerNameFor("movie")).toBe("nxsha");
    expect(providerNameFor("tv")).toBe("nxsha");
    expect(providerNameFor("anime")).toBe("megaplay");
    expect(providerFor("anime")).toBe(MegaPlayProvider);
    expect(providerFor("movie")).toBe(NxshaProvider);
    expect(providerFor("tv")).toBe(NxshaProvider);
  });

  it("forbids NXSHA from ever serving anime", () => {
    expect(NXSHA_CATEGORIES).not.toContain("anime");
    expect(() => NxshaProvider.assertCategory("anime")).toThrow(ProviderIsolationError);
  });

  it("forbids MegaPlay from ever serving movies or TV", () => {
    expect(MEGAPLAY_CATEGORIES).toEqual(["anime"]);
    expect(() => MegaPlayProvider.assertCategory("movie")).toThrow(ProviderIsolationError);
    expect(() => MegaPlayProvider.assertCategory("tv")).toThrow(ProviderIsolationError);
  });

  it("reports undocumented capabilities instead of inventing them", () => {
    expect(() => NxshaProvider.search()).toThrow(ProviderCapabilityError);
    expect(() => NxshaProvider.contentFetch()).toThrow(ProviderCapabilityError);
  });
});

describe("MegaPlay documented embed URLs", () => {
  it("builds the documented /stream/ani/{id}/{ep}/{lang} form", () => {
    expect(buildAniListStreamUrl(154587, 3, "sub")).toBe("https://megaplay.buzz/stream/ani/154587/3/sub");
    expect(buildAniListStreamUrl(154587, 1, "dub")).toBe("https://megaplay.buzz/stream/ani/154587/1/dub");
  });

  it("builds the documented /stream/mal/{id}/{ep}/{lang} form", () => {
    expect(buildMalStreamUrl(52991, 28, "dub")).toBe("https://megaplay.buzz/stream/mal/52991/28/dub");
  });

  it("builds the documented /stream/s-2/{episode_embed_id}/{lang} form", () => {
    expect(buildCatalogStreamUrl("365081", "sub")).toBe("https://megaplay.buzz/stream/s-2/365081/sub");
  });

  it("rejects undocumented languages and invalid ids", () => {
    // @ts-expect-error deliberately invalid language
    expect(() => buildAniListStreamUrl(1, 1, "eng")).toThrow(ProviderCapabilityError);
    expect(() => buildAniListStreamUrl(0, 1, "sub")).toThrow(ProviderCapabilityError);
    expect(() => buildMalStreamUrl(1, 0, "sub")).toThrow(ProviderCapabilityError);
    expect(() => buildCatalogStreamUrl("../../etc", "sub")).toThrow(ProviderCapabilityError);
  });

  it("prefers the AniList key, falls back to MAL only within MegaPlay", () => {
    expect(MegaPlayProvider.buildEmbedUrl({ anilistId: 10, idMal: 20, episode: 5 }, "sub")).toBe(
      "https://megaplay.buzz/stream/ani/10/5/sub",
    );
    expect(MegaPlayProvider.buildEmbedUrl({ anilistId: 10, idMal: 20, episode: 5 }, "sub", "mal")).toBe(
      "https://megaplay.buzz/stream/mal/20/5/sub",
    );
    expect(MegaPlayProvider.buildEmbedUrl({ anilistId: null, idMal: 20, episode: 5 }, "dub")).toBe(
      "https://megaplay.buzz/stream/mal/20/5/dub",
    );
    expect(() => MegaPlayProvider.buildEmbedUrl({ anilistId: null, idMal: null, episode: 5 }, "sub")).toThrow(
      ProviderCapabilityError,
    );
  });
});

describe("MegaPlay documented player events", () => {
  it("parses the documented time event", () => {
    expect(parseMegaPlayMessage({ event: "time", time: 12, duration: 100, percent: 0.12 }, MEGAPLAY_ORIGIN)).toEqual({
      kind: "time",
      time: 12,
      duration: 100,
      percent: 0.12,
    });
  });

  it("parses string-JSON payloads (documented listener does the same)", () => {
    expect(
      parseMegaPlayMessage(JSON.stringify({ type: "watching-log", currentTime: 30, duration: 240 }), MEGAPLAY_ORIGIN),
    ).toEqual({ kind: "watching-log", currentTime: 30, duration: 240 });
  });

  it("parses complete and error events", () => {
    expect(parseMegaPlayMessage({ event: "complete" }, MEGAPLAY_ORIGIN)).toEqual({ kind: "complete" });
    expect(parseMegaPlayMessage({ event: "error" }, MEGAPLAY_ORIGIN)).toEqual({ kind: "error" });
  });

  it("rejects wrong origins (documented production check)", () => {
    expect(parseMegaPlayMessage({ event: "complete" }, "https://evil.example")).toBeNull();
    expect(parseMegaPlayMessage({ event: "complete" }, "")).toBeNull();
  });

  it("rejects anything not in the documentation", () => {
    expect(parseMegaPlayMessage(null, MEGAPLAY_ORIGIN)).toBeNull();
    expect(parseMegaPlayMessage("not json", MEGAPLAY_ORIGIN)).toBeNull();
    expect(parseMegaPlayMessage({ event: "seek" }, MEGAPLAY_ORIGIN)).toBeNull();
    expect(parseMegaPlayMessage({ type: "nxsha:history" }, MEGAPLAY_ORIGIN)).toBeNull();
    expect(parseMegaPlayMessage({ event: "time" }, MEGAPLAY_ORIGIN)).toBeNull();
    expect(parseMegaPlayMessage({ event: "time", time: "x", duration: 1 }, MEGAPLAY_ORIGIN)).toBeNull();
    expect(parseMegaPlayMessage({ type: "watching-log" }, MEGAPLAY_ORIGIN)).toBeNull();
  });
});

describe("Anikoto documented response mapping (shapes verified live)", () => {
  it("maps a catalog row with mal_id/ani_id/terms_by_type", () => {
    const row = {
      id: 8910,
      title: "KAMUI: He's Behind You",
      mal_id: "63468",
      ani_id: "207674",
      poster: "https://cdn.anipixcdn.co/thumbnail/x.jpg",
      year: 2026,
      episodes: "12",
      terms_by_type: { genre: ["Comedy"], type: ["TV"] },
    };
    expect(mapAnikotoRow(row)).toEqual({
      id: 8910,
      title: "KAMUI: He's Behind You",
      mal_id: "63468",
      ani_id: "207674",
      poster: "https://cdn.anipixcdn.co/thumbnail/x.jpg",
      year: 2026,
      episodes: "12",
      type: "TV",
      genres: ["Comedy"],
    });
  });

  it("maps episode rows with episode_embed_id and embed_url.sub/dub", () => {
    const row = {
      id: 134111,
      title: "Episode 2",
      number: 2,
      episode_embed_id: "568167",
      embed_url: { sub: "https://megaplay.buzz/stream/s-2/568167/sub" },
    };
    expect(mapAnikotoEpisode(row)).toEqual({
      number: 2,
      episode_embed_id: "568167",
      embed_url: { sub: "https://megaplay.buzz/stream/s-2/568167/sub", dub: undefined },
      title: "Episode 2",
    });
  });
});

describe("TMDb→AniList episode mapping", () => {
  it("normalizes and matches titles across romaji/english/synonyms", () => {
    expect(normalizeTitle("Frieren: Beyond Journey's End")).toBe("frieren beyond journey s end");
    const e = entry({ id: 1, title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey's End", native: null } });
    expect(titleSimilarity("Frieren: Beyond Journey's End", e)).toBe(1);
    expect(titleSimilarity("sousou no frieren", e)).toBe(1);
  });

  it("picks the best root by title, format and year", () => {
    const candidates = [
      entry({ id: 1, format: "MOVIE", episodes: 1, startDate: { year: 2001 }, title: { romaji: "Sen to Chihiro", english: "Spirited Away", native: null } }),
      entry({ id: 2, format: "TV", episodes: 25, startDate: { year: 2019 }, title: { romaji: "Chihiro something else", english: null, native: null } }),
    ];
    const root = pickBestRoot(candidates, { title: "Spirited Away", year: 2001, mediaType: "movie" });
    expect(root?.id).toBe(1);
  });

  it("maps one TMDb season to one AniList entry (1:1)", () => {
    const root = entry({ id: 1, episodes: 25, startDate: { year: 2013 } });
    const chain = buildSeriesChain(root, new Map());
    const spans = planSeasonSpans(chain, [{ seasonNumber: 1, episodeCount: 25, airYear: 2013 }]);
    expect(mapEpisodeToEntry(spans, 1, 7)).toEqual({ entry: root, episode: 7 });
    expect(mapEpisodeToEntry(spans, 1, 25)).toEqual({ entry: root, episode: 25 });
    expect(mapEpisodeToEntry(spans, 1, 26)).toBeNull();
  });

  it("maps sequel seasons onto sequel entries (AniList franchise chain)", () => {
    const root = entry({ id: 1, episodes: 12, startDate: { year: 2021 } });
    const sequel = entry({ id: 2, episodes: 12, startDate: { year: 2022 } });
    const related = new Map([
      [1, [{ relationType: "SEQUEL", node: sequel }]],
      [2, [{ relationType: "PREQUEL", node: root }]],
    ]);
    const chain = buildSeriesChain(root, related);
    expect(chain.map((e) => e.id)).toEqual([1, 2]);
    const spans = planSeasonSpans(chain, [
      { seasonNumber: 1, episodeCount: 12, airYear: 2021 },
      { seasonNumber: 2, episodeCount: 12, airYear: 2022 },
    ]);
    expect(mapEpisodeToEntry(spans, 2, 3)).toEqual({ entry: sequel, episode: 3 });
  });

  it("maps a split-cour TMDb season across consecutive entries", () => {
    const cour1 = entry({ id: 1, episodes: 12, startDate: { year: 2021 } });
    const cour2 = entry({ id: 2, episodes: 13, startDate: { year: 2021 } });
    const chain = [cour1, cour2];
    const spans = planSeasonSpans(chain, [{ seasonNumber: 1, episodeCount: 25, airYear: 2021 }]);
    expect(mapEpisodeToEntry(spans, 1, 12)).toEqual({ entry: cour1, episode: 12 });
    expect(mapEpisodeToEntry(spans, 1, 13)).toEqual({ entry: cour2, episode: 1 });
    expect(mapEpisodeToEntry(spans, 1, 25)).toEqual({ entry: cour2, episode: 13 });
  });

  it("realigns by air year when chronological order drifts", () => {
    const old = entry({ id: 1, episodes: 26, startDate: { year: 2002 } });
    const newer = entry({ id: 2, episodes: 25, startDate: { year: 2017 } });
    const spans = planSeasonSpans([old, newer], [{ seasonNumber: 1, episodeCount: 25, airYear: 2017 }]);
    expect(mapEpisodeToEntry(spans, 1, 10)?.entry.id).toBe(2);
  });

  it("never maps specials (season 0) — documented limitation", () => {
    const root = entry({ id: 1, episodes: 25 });
    const spans = planSeasonSpans([root], [{ seasonNumber: 0, episodeCount: 2 }]);
    expect(mapEpisodeToEntry(spans, 0, 1)).toBeNull();
  });
});
