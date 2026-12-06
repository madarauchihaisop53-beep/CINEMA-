"use client";

/**
 * Smart TV remote navigation: arrow-key spatial focus movement,
 * OK/Enter to select, Back/Escape to return.
 *
 * Mark focusable elements with `data-tv-focus` (see components/ui/Button etc.).
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Direction, pickNext, rectFromDOM, Candidate } from "@/lib/spatial";
import { invokeBack } from "@/lib/back";

const KEY_TO_DIR: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable === true
  );
}

function getFocusable(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-tv-focus]"),
  ).filter((el) => {
    if (el.hasAttribute("disabled")) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    return el.getClientRects().length > 0;
  });
}

function moveFocus(dir: Direction) {
  const focusable = getFocusable();
  if (focusable.length === 0) return;

  const active = document.activeElement as HTMLElement | null;
  const activeRect = active && focusable.includes(active) ? rectFromDOM(active.getBoundingClientRect()) : null;

  const candidates: Candidate<HTMLElement>[] = [];
  for (const el of focusable) {
    if (el === active) continue;
    candidates.push({ rect: rectFromDOM(el.getBoundingClientRect()), value: el });
  }

  let next: HTMLElement | null;
  if (activeRect) {
    next = pickNext(activeRect, candidates, dir);
  } else {
    // Nothing focused yet: pick the element closest to the viewport center.
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    let best: { el: HTMLElement; d: number } | null = null;
    for (const el of focusable) {
      const r = el.getBoundingClientRect();
      const dx = r.left + r.width / 2 - cx;
      const dy = r.top + r.height / 2 - cy;
      const d = dx * dx + dy * dy;
      if (!best || d < best.d) best = { el, d };
    }
    next = best?.el ?? null;
  }

  if (next) {
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }
}

export function useRemoteNav(enabled = true) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) return;
    const goHome = () => router.push("/");

    function onKeyDown(e: KeyboardEvent) {
      const typing = isTypingTarget(e.target);

      // Back / Escape — Android TV remotes, browsers, keyboards.
      if (
        e.key === "Escape" ||
        e.key === "BrowserBack" ||
        e.key === "GoBack" ||
        e.keyCode === 461 ||
        e.keyCode === 10009 || // Tizen back
        (e.key === "Backspace" && !typing)
      ) {
        e.preventDefault();
        invokeBack(goHome);
        return;
      }

      if (typing) return;
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const dir = KEY_TO_DIR[e.key];
      if (dir) {
        e.preventDefault();
        moveFocus(dir);
        return;
      }

      // OK / Enter / Space on custom focusables (role=button divs etc.).
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        const el = document.activeElement as HTMLElement | null;
        if (el && el.matches("[data-tv-focus]") && !el.matches("button, a, input, select, textarea")) {
          e.preventDefault();
          el.click();
        } else if (e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, router]);
}
