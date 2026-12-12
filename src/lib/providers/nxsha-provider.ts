/**
 * NxshaProvider — CINEMA+'s provider for MOVIES and TV SERIES.
 *
 * API surface (all documented at https://nxsha.space/embed-history-guide.md,
 * SDK source previously inspected in full):
 *   - embed URLs:   https://nxsha.space/embed/{movie|tv}/...
 *   - history SDK:  https://nxsha.space/embed-history.js (attach/seek/progress)
 *   - raw channel:  nxsha:history postMessage events (authoritative saves)
 *
 * NXSHA documents NO catalog/search API — `search()` therefore throws
 * `ProviderCapabilityError` ("where supported" only). It must NEVER serve
 * anime: anime is MegaPlay's category, without fallback.
 */

import {
  buildNxshaEmbedUrl,
  buildNxshaDownloadUrl,
  buildHistoryId,
  isPlayable,
  mediaRefFromHistoryMedia,
  mediaRefsEqual,
  seriesKeyOf,
  NXSHA_ORIGIN,
  NXSHA_HISTORY_SDK_URL,
  NXSHA_IFRAME_SANDBOX,
  type NxshaMediaRef,
  type NxshaEmbedOptions,
} from "@/lib/nxsha";
import {
  ProviderCapabilityError,
  ProviderIsolationError,
  type ContentCategory,
  type PlaybackDescriptor,
} from "./types";

export const NXSHA_PROVIDER_NAME = "NxshaProvider";
export const NXSHA_CATEGORIES: readonly ContentCategory[] = ["movie", "tv"];

function assertNxshaCategory(category: ContentCategory): void {
  if (category !== "movie" && category !== "tv") {
    throw new ProviderIsolationError(NXSHA_PROVIDER_NAME, category);
  }
}

export const NxshaProvider = {
  name: NXSHA_PROVIDER_NAME,
  categories: NXSHA_CATEGORIES,
  origin: NXSHA_ORIGIN,
  historySdkUrl: NXSHA_HISTORY_SDK_URL,
  iframeSandbox: NXSHA_IFRAME_SANDBOX,

  /** Playback descriptor for the watch shell. */
  playback(): PlaybackDescriptor {
    return { provider: "nxsha" };
  },

  /** Category guard used by the routing layer. */
  assertCategory(category: ContentCategory): void {
    assertNxshaCategory(category);
  },

  /** Embed URL for a movie/TV ref (throws on unplayable refs, never on anime checks here). */
  buildEmbedUrl(ref: NxshaMediaRef, options?: NxshaEmbedOptions): string {
    if (!isPlayable(ref)) throw new ProviderCapabilityError(NXSHA_PROVIDER_NAME, `id ${ref.id}`);
    return buildNxshaEmbedUrl(ref, options);
  },

  buildDownloadUrl(ref: NxshaMediaRef): string {
    return buildNxshaDownloadUrl(ref);
  },

  buildHistoryId(ref: NxshaMediaRef): string {
    return buildHistoryId(ref);
  },

  /** The documented history SDK leaves content/search out entirely. */
  search(): never {
    throw new ProviderCapabilityError(NXSHA_PROVIDER_NAME, "search");
  },

  contentFetch(): never {
    throw new ProviderCapabilityError(NXSHA_PROVIDER_NAME, "content listing");
  },

  /** Helpers shared with the Nxsha player component. */
  parseMedia(media: { id?: number | string; type?: string; season?: number; episode?: number }) {
    return mediaRefFromHistoryMedia(media as never);
  },
  mediaRefsEqual,
  seriesKeyOf,
} as const;
