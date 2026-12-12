/**
 * Central content-routing layer: one strict rule, no exceptions —
 *
 *   movie  → NxshaProvider
 *   tv     → NxshaProvider
 *   anime  → MegaPlayProvider
 *
 * "Anime" follows CINEMA+'s existing Anime category definition (TMDb genre 16
 * Animation + original language ja), so anime movies count as anime too, and
 * non-Japanese animation (e.g. Western cartoons) stays TV/movie → NXSHA.
 *
 * There is NO fallback between providers: if the selected provider cannot
 * serve its own category, the error surfaces to the UI as-is.
 */

import { NxshaProvider } from "./nxsha-provider";
import { MegaPlayProvider } from "./megaplay-provider";
import { ProviderIsolationError, type ContentCategory, type PlaybackDescriptor } from "./types";

export interface CategoryInput {
  mediaType: "movie" | "tv";
  genres: Array<{ id: number }>;
  originalLanguage?: string;
}

/** Animation (TMDb genre 16) + Japanese original language = anime. */
export function categorizeTitle(input: CategoryInput): ContentCategory {
  const isAnimation = input.genres.some((g) => g.id === 16);
  const isJapanese = (input.originalLanguage ?? "") === "ja";
  if (isAnimation && isJapanese) return "anime";
  return input.mediaType;
}

export type ProviderName = "nxsha" | "megaplay";

export function providerNameFor(category: ContentCategory): ProviderName {
  return category === "anime" ? "megaplay" : "nxsha";
}

/** The central selector. Throws ProviderIsolationError on unknown categories. */
export function providerFor(category: ContentCategory): typeof NxshaProvider | typeof MegaPlayProvider {
  if (category === "anime") return MegaPlayProvider;
  if (category === "movie" || category === "tv") return NxshaProvider;
  throw new ProviderIsolationError("router", category as ContentCategory);
}

/** Playback descriptor for NXSHA-backed (movie/tv) watch pages. */
export function nxshaPlayback(): PlaybackDescriptor {
  return NxshaProvider.playback();
}

export { ProviderIsolationError };
export type { ContentCategory, PlaybackDescriptor };
