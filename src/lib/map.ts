/** Map TMDb payloads into UI card items (shared by server and client code). */

import type { TmdbListResult } from "./tmdb";

export interface CardItem {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  voteAverage: number;
  year?: string;
  subtitle?: string;
  progressPercent?: number;
  href?: string;
}

function year(date?: string): string | undefined {
  return date ? date.slice(0, 4) : undefined;
}

/** Returns null for untyped junk entries — never invents a media type. */
export function toCardItem(item: TmdbListResult): CardItem | null {
  const mediaType: "movie" | "tv" | null =
    item.media_type === "movie" || item.media_type === "tv"
      ? item.media_type
      : item.title || item.release_date
        ? "movie"
        : item.name || item.first_air_date
          ? "tv"
          : null;
  if (!mediaType) return null;

  return {
    id: item.id,
    mediaType,
    title: item.title || item.name || "Untitled",
    posterPath: item.poster_path,
    voteAverage: item.vote_average ?? 0,
    year: year(item.release_date ?? item.first_air_date),
  };
}

export function toCardItems(items: TmdbListResult[]): CardItem[] {
  return items.map((i) => toCardItem(i)).filter((i): i is CardItem => i !== null);
}
