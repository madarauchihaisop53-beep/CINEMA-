/**
 * Shared provider-layer types for CINEMA+'s strict content separation:
 *
 *   NXSHA    → movies + TV series (and their episodes)
 *   MegaPlay → anime ONLY (anime movies, series and episodes)
 *
 * There is no cross-provider fallback anywhere in this layer: a provider that
 * cannot serve its own category surfaces an error instead of leaking the
 * request to the other provider.
 */

export type ContentCategory = "movie" | "tv" | "anime";

export interface ProviderCategoryMap {
  nxsha: readonly ("movie" | "tv")[];
  megaplay: readonly ("anime")[];
}

/** What the watch shell needs to mount the right player. */
export type PlaybackDescriptor =
  | { provider: "nxsha" }
  | {
      provider: "megaplay";
      /** AniList id (primary documented key) — null when unresolved. */
      anilistId: number | null;
      /** MAL id (documented alternate key, used for same-provider retry). */
      idMal: number | null;
      /** MegaPlay episode number within the resolved entry (1 for movies). */
      episode: number;
      /** Title of the resolved AniList entry, for the "mapped via" note. */
      matchedTitle: string | null;
    };

/** Thrown when a provider is asked to serve a category it must never touch. */
export class ProviderIsolationError extends Error {
  constructor(provider: string, category: ContentCategory) {
    super(
      `${provider} must never serve "${category}" content — strict provider isolation forbids cross-provider use and fallback.`,
    );
    this.name = "ProviderIsolationError";
  }
}

/** Thrown when a provider is asked for a capability its API does not document. */
export class ProviderCapabilityError extends Error {
  constructor(provider: string, capability: string) {
    super(`${provider}'s documented API does not support ${capability}.`);
    this.name = "ProviderCapabilityError";
  }
}

/** Thrown when a provider cannot serve content from its own category. */
export class ProviderContentError extends Error {
  constructor(provider: string, message: string) {
    super(`${provider}: ${message}`);
    this.name = "ProviderContentError";
  }
}
