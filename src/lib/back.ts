/**
 * Back-button registry: overlays (drawers, modals) register a close handler;
 * the remote-nav Escape handler runs the newest one, then walks the app's own
 * route history — and only falls back to Home when there is none.
 *
 * A route stack (kept in sync by TvNavProvider) guarantees Back never ejects
 * the user to `about:blank` on deep links, which plain history.back() can do.
 */

type BackHandler = () => boolean;

const handlers: BackHandler[] = [];

const routeStack: string[] = [];
let routeCursor = -1;
const MAX_STACK = 50;

/** Record the app route currently shown (called on every pathname change). */
export function noteRouteChange(path: string): void {
  if (routeStack[routeCursor] === path) return;
  // Backward browser navigation
  if (routeCursor > 0 && routeStack[routeCursor - 1] === path) {
    routeCursor--;
    return;
  }
  // Forward browser navigation
  if (routeStack[routeCursor + 1] === path) {
    routeCursor++;
    return;
  }
  // New route: drop any forward entries, then push
  routeStack.splice(routeCursor + 1);
  routeStack.push(path);
  routeCursor = routeStack.length - 1;
  if (routeStack.length > MAX_STACK) {
    routeStack.shift();
    routeCursor--;
  }
}

/** How many in-app steps Back can walk (0 on a freshly deep-linked page). */
export function routeDepth(): number {
  return Math.max(0, routeCursor);
}

export function registerBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  return () => {
    const idx = handlers.indexOf(handler);
    if (idx >= 0) handlers.splice(idx, 1);
  };
}

export function invokeBack(fallback?: () => void): void {
  // 1. Let overlays (drawers/modals) consume the Back press first.
  for (let i = handlers.length - 1; i >= 0; i--) {
    try {
      if (handlers[i]()) return;
    } catch {
      /* ignore */
    }
  }
  // 2. Walk in-app history when we have it (never leaves the app).
  if (routeCursor > 0 && typeof window !== "undefined") {
    window.history.back();
    return;
  }
  // 3. Deep-linked entry page: go Home instead of exiting to about:blank.
  fallback?.();
}
