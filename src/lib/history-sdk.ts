/**
 * Loader + typings for the Nxsha Watch History SDK (https://nxsha.space/embed-history.js).
 *
 * The SDK securely wires `history=1` parent callbacks and resume. When it cannot
 * run (blocked script, unsupported nested provider), we say so honestly in the UI
 * instead of pretending progress is saved.
 */

export interface NxshaHistoryPlayback {
  currentTime: number;
  duration: number;
  percent: number;
  paused: boolean;
  ended: boolean;
}

export interface NxshaHistoryMedia {
  type: string;
  id: string | number;
  season?: number;
  episode?: number;
}

export interface NxshaHistoryEvent {
  type: "nxsha:history";
  version: 1;
  event: string;
  sessionId: string;
  sequence: number;
  historyId: string;
  media: NxshaHistoryMedia;
  playback: NxshaHistoryPlayback | null;
  capabilities?: { progress: boolean; seek: boolean };
  timestamp: number;
  reason?: string;
}

export interface NxshaHistoryController {
  seek(seconds: number): boolean;
  getProgress(): NxshaHistoryEvent | null;
  destroy(): void;
}

export interface NxshaHistoryAttachOptions {
  historyId: string;
  src?: string;
  onReady?: (event: NxshaHistoryEvent) => void;
  onProgress?: (event: NxshaHistoryEvent) => void;
  onUnsupported?: (event: NxshaHistoryEvent) => void;
  onEvent?: (event: NxshaHistoryEvent) => void;
}

export interface NxshaHistoryApi {
  attach(
    iframe: HTMLIFrameElement,
    options: NxshaHistoryAttachOptions,
  ): NxshaHistoryController;
}

declare global {
  interface Window {
    NxshaHistory?: NxshaHistoryApi;
  }
}

let sdkPromise: Promise<NxshaHistoryApi | null> | null = null;

/** Load the Nxsha history SDK once per page. Resolves null when unavailable. */
export function loadNxshaHistorySdk(timeoutMs = 10_000): Promise<NxshaHistoryApi | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.NxshaHistory) return Promise.resolve(window.NxshaHistory);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://nxsha.space/embed-history.js";
    script.async = true;

    const timer = setTimeout(() => resolve(null), timeoutMs);

    script.onload = () => {
      clearTimeout(timer);
      resolve(window.NxshaHistory ?? null);
    };
    script.onerror = () => {
      clearTimeout(timer);
      sdkPromise = null; // allow a later retry
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}
