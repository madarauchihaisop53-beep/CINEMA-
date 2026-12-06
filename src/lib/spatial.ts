/**
 * Spatial navigation for Smart TV remotes / arrow keys.
 * Pure geometry: the React hook wires this to the DOM.
 */

export type Direction = "up" | "down" | "left" | "right";

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface Candidate<T> {
  rect: Rect;
  value: T;
}

function center(r: Rect): { x: number; y: number } {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Pick the best candidate to focus when moving `dir` from `current`.
 *
 * Score = distance along the movement axis (0 when already overlapping)
 *       + 2.5 × misalignment on the perpendicular axis.
 */
export function pickNext<T>(current: Rect, candidates: Candidate<T>[], dir: Direction): T | null {
  const cur = center(current);
  let best: Candidate<T> | null = null;
  let bestScore = Infinity;

  for (const c of candidates) {
    const cc = center(c.rect);
    let along: number;
    let across: number;

    switch (dir) {
      case "right":
        if (cc.x <= cur.x + 1) continue;
        along = Math.max(0, c.rect.left - current.right);
        across = Math.abs(cc.y - cur.y);
        break;
      case "left":
        if (cc.x >= cur.x - 1) continue;
        along = Math.max(0, current.left - c.rect.right);
        across = Math.abs(cc.y - cur.y);
        break;
      case "down":
        if (cc.y <= cur.y + 1) continue;
        along = Math.max(0, c.rect.top - current.bottom);
        across = Math.abs(cc.x - cur.x);
        break;
      case "up":
        if (cc.y >= cur.y - 1) continue;
        along = Math.max(0, current.top - c.rect.bottom);
        across = Math.abs(cc.x - cur.x);
        break;
    }

    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return best ? best.value : null;
}

/** Element visibility check usable in jsdom-less browsers. */
export function isFocusableVisible(el: {
  getClientRects: () => ArrayLike<unknown>;
  hasAttribute: (name: string) => boolean;
  getAttribute: (name: string) => string | null;
}): boolean {
  if (el.hasAttribute("disabled")) return false;
  if (el.getAttribute("aria-hidden") === "true") return false;
  return el.getClientRects().length > 0;
}

export function rectFromDOM(r: DOMRect): Rect {
  return {
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}
