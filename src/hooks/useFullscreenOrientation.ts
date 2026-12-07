"use client";

/**
 * Mobile fullscreen → landscape; fullscreen exit / navigation → portrait.
 *
 * Listens for `fullscreenchange` on the document, which fires for ALL exit
 * paths (player controls, browser chrome, Back): when Nxsha goes fullscreen
 * inside its iframe, the iframe element becomes the parent's fullscreen
 * element, so this fires the same way as our own container fullscreen.
 */

import { useEffect } from "react";
import { createOrientationManager } from "@/lib/orientation";

export function useFullscreenOrientation(): void {
  useEffect(() => {
    if (typeof document === "undefined") return;

    const manager = createOrientationManager({
      orientation:
        typeof screen !== "undefined"
          ? ((screen as Screen & { orientation?: { lock?: (o: string) => Promise<unknown>; unlock?: () => void } })
              .orientation ?? null)
          : null,
      coarsePointer: () => {
        try {
          return window.matchMedia("(pointer: coarse)").matches;
        } catch {
          return false;
        }
      },
    });

    const onFullscreenChange = () => {
      manager.onFullscreenChange(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    // If the page mounts while already fullscreen (bfcache restore), sync once.
    onFullscreenChange();

    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      manager.dispose();
    };
  }, []);
}
