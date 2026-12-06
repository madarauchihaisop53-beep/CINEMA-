import { describe, it, expect } from "vitest";
import {
  buildNxshaEmbedUrl,
  buildNxshaPath,
  buildNxshaDownloadUrl,
  buildHistoryId,
  isPlayable,
  mediaRefFromHistoryMedia,
  mediaRefsEqual,
  NXSHA_ORIGIN,
} from "@/lib/nxsha";

describe("Nxsha embed URL generation", () => {
  it("builds movie embed URLs with TMDb IDs (docs: /embed/movie/550)", () => {
    expect(buildNxshaPath({ type: "movie", id: 550 })).toBe("/embed/movie/550");
    expect(buildNxshaEmbedUrl({ type: "movie", id: 550 })).toBe(
      "https://nxsha.space/embed/movie/550",
    );
  });

  it("builds TV embed URLs with season + episode (docs: /embed/tv/1399/1/1)", () => {
    expect(buildNxshaPath({ type: "tv", id: 1399, season: 1, episode: 1 })).toBe(
      "/embed/tv/1399/1/1",
    );
    expect(buildNxshaEmbedUrl({ type: "tv", id: 1399, season: 2, episode: 7 })).toBe(
      "https://nxsha.space/embed/tv/1399/2/7",
    );
  });

  it("supports TMDb specials (season 0)", () => {
    expect(buildNxshaPath({ type: "tv", id: 1399, season: 0, episode: 1 })).toBe(
      "/embed/tv/1399/0/1",
    );
  });

  it("supports IMDb IDs as documented", () => {
    expect(buildNxshaPath({ type: "movie", id: "tt0137523" })).toBe("/embed/movie/tt0137523");
  });

  it("serializes only documented playback parameters", () => {
    const url = buildNxshaEmbedUrl(
      { type: "movie", id: 550 },
      {
        autoplay: true,
        muted: true,
        fullscreen: true,
        autoplayNext: true,
        sub: "hi",
        lang: "en",
        color: "netflix",
        disableDlButton: true,
        disableAppAd: true,
        server: "Mahalala - [Multi-Lang]",
        oneServer: true,
      },
    );
    const u = new URL(url);
    expect(u.origin).toBe(NXSHA_ORIGIN);
    expect(u.pathname).toBe("/embed/movie/550");
    expect(u.searchParams.get("autoplay")).toBe("true");
    expect(u.searchParams.get("muted")).toBe("true");
    expect(u.searchParams.get("fullscreen")).toBe("true");
    expect(u.searchParams.get("autoplayNext")).toBe("true");
    expect(u.searchParams.get("sub")).toBe("hi");
    expect(u.searchParams.get("lang")).toBe("en");
    expect(u.searchParams.get("color")).toBe("netflix");
    expect(u.searchParams.get("disable_dl_button")).toBe("true");
    expect(u.searchParams.get("disable_app_ad")).toBe("true");
    expect(u.searchParams.get("server")).toBe("Mahalala - [Multi-Lang]");
    expect(u.searchParams.get("one_server")).toBe("true");
    // No invented params:
    expect([...u.searchParams.keys()].sort()).toEqual(
      [
        "autoplay",
        "autoplayNext",
        "color",
        "disable_app_ad",
        "disable_dl_button",
        "fullscreen",
        "lang",
        "muted",
        "one_server",
        "server",
        "sub",
      ].sort(),
    );
  });

  it("omits disabled flags entirely (player defaults preserved)", () => {
    const url = buildNxshaEmbedUrl({ type: "movie", id: 550 }, { autoplay: false, muted: false });
    expect(url).toBe("https://nxsha.space/embed/movie/550");
  });

  it("rejects invalid ISO 639-1 subtitle/language codes", () => {
    const url = buildNxshaEmbedUrl(
      { type: "movie", id: 550 },
      { sub: "english", lang: "ENG" },
    );
    expect(url).toBe("https://nxsha.space/embed/movie/550");
  });

  it("normalizes valid language codes to lowercase", () => {
    const url = buildNxshaEmbedUrl({ type: "movie", id: 550 }, { sub: "HI", lang: "EN" });
    const u = new URL(url);
    expect(u.searchParams.get("sub")).toBe("hi");
    expect(u.searchParams.get("lang")).toBe("en");
  });

  it("emits raw history integration params only when requested", () => {
    const url = buildNxshaEmbedUrl(
      { type: "movie", id: 550 },
      { history: true, parentOrigin: "https://cinema.example", historyId: "cinema-plus:movie:550" },
    );
    const u = new URL(url);
    expect(u.searchParams.get("history")).toBe("1");
    expect(u.searchParams.get("parent_origin")).toBe("https://cinema.example");
    expect(u.searchParams.get("history_id")).toBe("cinema-plus:movie:550");
  });

  it("rejects invalid history ids (credentials/long/odd chars)", () => {
    expect(() =>
      buildNxshaEmbedUrl(
        { type: "movie", id: 550 },
        { history: true, historyId: "bad id!!" },
      ),
    ).toThrow();
    expect(() =>
      buildNxshaEmbedUrl(
        { type: "movie", id: 550 },
        { history: true, historyId: "x".repeat(129) },
      ),
    ).toThrow();
  });

  it("builds stable history IDs per media identity", () => {
    expect(buildHistoryId({ type: "movie", id: 550 })).toBe("cinema-plus:movie:550");
    expect(buildHistoryId({ type: "tv", id: 1399, season: 1, episode: 2 })).toBe(
      "cinema-plus:tv:1399:1:2",
    );
  });

  it("validates media identifiers instead of building broken URLs", () => {
    expect(isPlayable({ type: "movie", id: 550 })).toBe(true);
    expect(isPlayable({ type: "movie", id: "" })).toBe(false);
    expect(isPlayable({ type: "movie", id: "a/b" })).toBe(false);
    expect(isPlayable({ type: "tv", id: 1399, season: 1, episode: 0 })).toBe(false);
    expect(isPlayable({ type: "tv", id: 1399, season: -1, episode: 1 })).toBe(false);
    expect(isPlayable({ type: "tv", id: 1399, season: 1.5, episode: 1 })).toBe(false);
  });

  it("builds Nxsha download page links (no rehosting)", () => {
    expect(buildNxshaDownloadUrl({ type: "movie", id: 550 })).toBe(
      "https://nxsha.space/dl/movie/550",
    );
    expect(buildNxshaDownloadUrl({ type: "tv", id: 1399, season: 1, episode: 2 })).toBe(
      "https://nxsha.space/dl/tv/1399/1/2",
    );
  });

  it("parses history media identity and compares refs", () => {
    expect(mediaRefFromHistoryMedia({ type: "movie", id: "550" })).toEqual({
      type: "movie",
      id: "550",
    });
    expect(
      mediaRefFromHistoryMedia({ type: "tv", id: 1399, season: 1, episode: 2 }),
    ).toEqual({ type: "tv", id: 1399, season: 1, episode: 2 });
    expect(mediaRefFromHistoryMedia({ type: "tv", id: 1399 })).toBeNull();

    expect(
      mediaRefsEqual({ type: "movie", id: 550 }, { type: "movie", id: "550" }),
    ).toBe(true);
    expect(
      mediaRefsEqual(
        { type: "tv", id: 1399, season: 1, episode: 2 },
        { type: "tv", id: 1399, season: 1, episode: 3 },
      ),
    ).toBe(false);
  });
});
