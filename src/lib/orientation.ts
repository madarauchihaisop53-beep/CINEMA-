/**
 * Screen orientation management for fullscreen playback (mobile).
 *
 * Uses the Screen Orientation API where available (Android Chrome). Locking is
 * ONLY attempted on touch-first devices, so desktop and Smart TV fullscreen
 * behaviour is never touched. Every call is deduplicated and failure-tolerant:
 * iOS Safari exposes no `orientation.lock`, and browsers may reject locks —
 * both are handled silently.
 */

export interface OrientationLike {
  lock?(orientation: string): Promise<unknown>;
  unlock?(): void;
}

export interface OrientationManagerDeps {
  /** Real or mocked Screen Orientation object. */
  orientation?: OrientationLike | null;
  /** True on touch-first (mobile) devices — the only place we lock. */
  coarsePointer?: () => boolean;
}

export interface OrientationManager {
  /** Call on every `fullscreenchange`. `fullscreen` = a fullscreen element exists. */
  onFullscreenChange(fullscreen: boolean): void;
  /** Release any lock (navigation away, unmount). */
  dispose(): void;
  /** Introspection for tests. */
  isLocked(): boolean;
}

export function createOrientationManager(deps: OrientationManagerDeps): OrientationManager {
  let locked = false;

  const unlock = () => {
    if (!locked) return;
    locked = false;
    try {
      deps.orientation?.unlock?.();
    } catch {
      /* some browsers throw when no lock is held — never break the page */
    }
  };

  const lock = () => {
    if (locked) return; // dedupe duplicate fullscreenchange/requests
    const orientation = deps.orientation;
    if (!orientation || typeof orientation.lock !== "function") return; // unsupported
    if (deps.coarsePointer && !deps.coarsePointer()) return; // desktop/TV: never interfere
    locked = true; // set before the async call so re-entry is deduped
    try {
      const result = orientation.lock("landscape");
      if (result && typeof (result as Promise<unknown>).catch === "function") {
        (result as Promise<unknown>).catch(() => {
          // Permission denied / unsupported even though lock() exists.
          locked = false;
        });
      }
    } catch {
      locked = false;
    }
  };

  return {
    onFullscreenChange(fullscreen: boolean) {
      if (fullscreen) lock();
      else unlock();
    },
    dispose: unlock,
    isLocked: () => locked,
  };
}
