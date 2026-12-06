/**
 * Back-button registry: overlays (drawers, modals) register a close handler;
 * the remote-nav Escape handler runs the newest one, else browser history.
 * `fallback` (a router navigation) is used only when there is no history to pop.
 */

type BackHandler = () => boolean;

const stack: BackHandler[] = [];

export function registerBackHandler(handler: BackHandler): () => void {
  stack.push(handler);
  return () => {
    const idx = stack.indexOf(handler);
    if (idx >= 0) stack.splice(idx, 1);
  };
}

export function invokeBack(fallback?: () => void): void {
  for (let i = stack.length - 1; i >= 0; i--) {
    try {
      if (stack[i]()) return;
    } catch {
      /* ignore */
    }
  }
  if (typeof window !== "undefined" && window.history.length > 1) {
    window.history.back();
  } else {
    fallback?.();
  }
}
