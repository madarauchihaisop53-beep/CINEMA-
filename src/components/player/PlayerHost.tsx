"use client";

/**
 * Persistent Nxsha player host.
 *
 * Next.js App Router remounts the page subtree when dynamic route params
 * change (e.g. /watch/tv/1399/1/1 → /watch/tv/1399/1/2 after an auto-next),
 * which would destroy the running Nxsha iframe session mid-playback.
 *
 * Solution: the player is portaled into ONE stable container node owned here
 * (React never re-targets the portal, so the iframe DOM node and its session
 * survive), and the watch page simply MOVES that container node into its slot
 * with plain DOM APIs. Navigating away from /watch tears the player down after
 * a short grace period that a remount cancels.
 */

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { NxshaPlayer, NxshaPlayerProps } from "./NxshaPlayer";

interface SurfaceState {
  props: NxshaPlayerProps | null;
}

const EMPTY: SurfaceState = { props: null };
let state: SurfaceState = EMPTY;
const listeners = new Set<() => void>();
let clearTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  state = { ...state };
  for (const listener of listeners) listener();
}

/** Stable portal target — created once, moved between watch pages via DOM. */
let container: HTMLDivElement | null = null;
function getPlayerContainer(): HTMLDivElement | null {
  if (typeof document === "undefined") return null;
  if (!container) {
    container = document.createElement("div");
    container.id = "cinema-player-container";
    container.style.display = "contents";
  }
  return container;
}

export const playerSurface = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): SurfaceState {
    return state;
  },
  /** Register (or re-target) the player slot with the current player props. */
  mount(slot: HTMLElement, props: NxshaPlayerProps): void {
    if (clearTimer) {
      clearTimeout(clearTimer);
      clearTimer = null;
    }
    // Move the stable container into this slot — the portal target never
    // changes, so the NxshaPlayer subtree (and live iframe session) persists.
    const node = getPlayerContainer();
    if (node && node.parentElement !== slot) slot.appendChild(node);
    state = { props };
    emit();
  },
  /** Push updated props (episode changed but the surface is stable). */
  update(props: NxshaPlayerProps): void {
    if (!state.props) return;
    if (state.props === props) return;
    state = { props };
    emit();
  },
  /**
   * The surface unmounted. Delay the teardown so a remount (Next.js param
   * navigation / auto-next) keeps the SAME portal children and live session,
   * while truly leaving /watch destroys the player.
   */
  unmount(): void {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      clearTimer = null;
      // Not cancelled by a re-mount within the grace period → leave /watch.
      state = EMPTY;
      emit();
      getPlayerContainer()?.remove();
    }, 800);
  },
};

export function PlayerHost() {
  const surface = useSyncExternalStore(
    playerSurface.subscribe,
    playerSurface.getSnapshot,
    playerSurface.getSnapshot,
  );
  const target = getPlayerContainer();
  if (!target || !surface.props) return null;
  return createPortal(<NxshaPlayer {...surface.props} />, target);
}
