"use client";

/**
 * Persistent watch-shell host.
 *
 * Next.js remounts page subtrees (and any layout whose own dynamic params
 * change) on navigation, which destroys a running Nxsha iframe — a reload
 * without user activation also mutes/blocks audio and used to re-apply stale
 * resume positions. The fix: the whole watch UI renders from `app/watch/layout.tsx`
 * (a segment with NO dynamic params, therefore never remounted while staying
 * under /watch), and the per-episode pages only PUSH their server-fetched data
 * into this tiny store via `WatchDataRegistrar`.
 *
 * Result: navigating between episodes (manual or provider auto-next) re-renders
 * the same WatchShell / NxshaPlayer instances — the iframe and its playback
 * session survive, sound continues, and no stale resume seek can fire.
 */

import { useLayoutEffect, useSyncExternalStore } from "react";
import { WatchShell, type WatchShellProps } from "./WatchShell";

interface SurfaceState {
  props: WatchShellProps | null;
}

const EMPTY: SurfaceState = { props: null };
let state: SurfaceState = EMPTY;
const listeners = new Set<() => void>();
let clearTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  state = { ...state };
  for (const listener of listeners) listener();
}

export const watchSurface = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): SurfaceState {
    return state;
  },
  /** Publish the current watch page's data (called by the page registrar). */
  set(props: WatchShellProps): void {
    if (clearTimer) {
      clearTimeout(clearTimer);
      clearTimer = null;
    }
    if (state.props === props) return;
    state = { props };
    emit();
  },
  /**
   * The page unmounted. Delay teardown so an episode navigation (page remount)
   * keeps the shell — and the live player session — while truly leaving /watch
   * destroys everything.
   */
  scheduleClear(): void {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      clearTimer = null;
      state = EMPTY;
      emit();
    }, 800);
  },
};

/** Rendered from /watch/layout — stays mounted across all watch navigations. */
export function WatchShellHost() {
  const surface = useSyncExternalStore(
    watchSurface.subscribe,
    watchSurface.getSnapshot,
    () => EMPTY, // server snapshot: always empty (module state must not leak between SSR requests)
  );
  if (!surface.props) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center bg-ink">
        <div className="flex flex-col items-center gap-4">
          <span className="h-12 w-12 animate-spin rounded-full border-[3px] border-white/15 border-t-accent" />
          <p className="text-zinc-300">Loading player…</p>
        </div>
      </div>
    );
  }
  return <WatchShell {...surface.props} />;
}

/**
 * Rendered by the (server) watch pages: hands the freshly fetched episode data
 * to the persistent host. The component itself renders nothing.
 */
export function WatchDataRegistrar(props: WatchShellProps) {
  useLayoutEffect(() => {
    watchSurface.set(props);
    return () => watchSurface.scheduleClear();
  }, [props]);
  return null;
}
