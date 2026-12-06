import { describe, it, expect } from "vitest";
import { toCardItems } from "@/lib/map";
import { formatClock, formatRuntime, episodeLabel, formatRating } from "@/lib/format";

describe("TMDb → card mapping", () => {
  it("maps movies and TV shows with correct types and years", () => {
    const cards = toCardItems(
      [
        {
          id: 550,
          title: "Fight Club",
          poster_path: "/p.jpg",
          backdrop_path: "/b.jpg",
          overview: "",
          vote_average: 8.4,
          vote_count: 100,
          release_date: "1999-10-15",
        },
        {
          id: 1399,
          name: "Game of Thrones",
          poster_path: "/p2.jpg",
          backdrop_path: null,
          overview: "",
          vote_average: 8.5,
          vote_count: 100,
          first_air_date: "2011-04-17",
        },
      ],
    );
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({ id: 550, mediaType: "movie", year: "1999" });
    expect(cards[1]).toMatchObject({ id: 1399, mediaType: "tv", year: "2011" });
  });

  it("drops untyped junk entries", () => {
    const cards = toCardItems([{ id: 1, poster_path: null, backdrop_path: null, overview: "", vote_average: 0, vote_count: 0 }]);
    expect(cards).toHaveLength(0);
  });
});

describe("formatters", () => {
  it("formats clock time", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(3661)).toBe("1:01:01");
    expect(formatClock(null)).toBe("0:00");
  });
  it("formats runtime", () => {
    expect(formatRuntime(139)).toBe("2h 19m");
    expect(formatRuntime(45)).toBe("45m");
    expect(formatRuntime(null)).toBe("—");
  });
  it("formats episode labels and ratings", () => {
    expect(episodeLabel(2, 5)).toBe("S2 E5");
    expect(formatRating(8.434)).toBe("8.4");
    expect(formatRating(0)).toBe("NR");
  });
});
