/**
 * CINEMA+ Privacy Shield — client-side protection engine.
 *
 * Scope: ONLY our own document. The Nxsha player iframe is cross-origin and is
 * never touched: we do not inject into it, and we never interfere with ads or
 * requests that happen inside it. Protections can be toggled at runtime and
 * fully uninstalled (OFF = optional protections disabled).
 *
 * Protections (when ON):
 *   1. Third-party tracker request blocking (fetch / XHR / sendBeacon / EventSource)
 *      using the curated EasyPrivacy + DuckDuckGo Tracker Radar rules.
 *   2. Pop-up shield: blocks window.open calls that are not tied to a user
 *      gesture or that point at suspicious destinations.
 *   3. External navigation guard: suspicious destinations require explicit
 *      confirmation; every new-tab link is forced to rel=noopener,noreferrer.
 */

import {
  classifyExternalUrl,
  isAlwaysAllowedHost,
  isTrackerHost,
  isThirdPartyHost,
  type UrlVerdict,
} from "./privacy-rules";

export type PrivacyEvent =
  | { type: "tracker-blocked"; host: string }
  | { type: "popup-blocked"; url: string }
  | { type: "popup-suspicious"; url: string; verdict: UrlVerdict }
  | { type: "link-suspicious"; url: string; verdict: UrlVerdict; proceed: () => void };

type PrivacyListener = (event: PrivacyEvent) => void;

const listeners = new Set<PrivacyListener>();

export function onPrivacyEvent(listener: PrivacyListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(event: PrivacyEvent): void {
  for (const l of [...listeners]) {
    try {
      l(event);
    } catch {
      /* listener errors never break the page */
    }
  }
}

/* ------------------------------ state ------------------------------ */

let active = false;

export function isPrivacyActive(): boolean {
  return active;
}

/* --------------------------- user gestures --------------------------- */

let lastGestureAt = 0;

function noteGesture(): void {
  lastGestureAt = Date.now();
}

function gestureActive(): boolean {
  try {
    const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } })
      .userActivation;
    if (ua && typeof ua.isActive === "boolean") return ua.isActive;
  } catch {
    /* fall through */
  }
  return Date.now() - lastGestureAt < 2500;
}

/* ------------------------- request filtering ------------------------- */

function requestHost(raw: string): { url: URL; host: string } | null {
  try {
    const url = new URL(raw, window.location.href);
    return { url, host: url.hostname.toLowerCase() };
  } catch {
    return null;
  }
}

/** True when a request from our document should be blocked. */
export function shouldBlockRequest(raw: string): boolean {
  const parsed = requestHost(raw);
  if (!parsed) return false;
  const { url, host } = parsed;
  // Never block first-party, playback (Nxsha), metadata/images (TMDb), platform.
  if (url.origin === window.location.origin) return false;
  if (isAlwaysAllowedHost(host)) return false;
  if (!isThirdPartyHost(host, window.location.hostname)) return false;
  return isTrackerHost(host);
}

/* --------------------------- patch records --------------------------- */

type Originals = {
  fetch: typeof window.fetch;
  xhrOpen: typeof XMLHttpRequest.prototype.open;
  xhrSend: typeof XMLHttpRequest.prototype.send;
  beacon: typeof navigator.sendBeacon;
  open: typeof window.open;
  eventSource: typeof window.EventSource;
};

let originals: Originals | null = null;

const XHR_URL = Symbol("privacy:url");
const XHR_BLOCKED = Symbol("privacy:blocked");

/* --------------------------- click handling --------------------------- */

function onDocumentClick(ev: MouseEvent): void {
  const target = ev.target as Element | null;
  const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return;

  // Enforce safe new-tab behavior for every link we serve.
  if (anchor.target === "_blank" || ev.metaKey || ev.ctrlKey) {
    const rel = new Set((anchor.rel || "").split(/\s+/).filter(Boolean));
    rel.add("noopener");
    rel.add("noreferrer");
    anchor.rel = [...rel].join(" ");
  }

  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#")) return;

  let dest: URL;
  try {
    dest = new URL(anchor.href);
  } catch {
    return;
  }
  if (dest.origin === window.location.origin) return; // internal navigation

  const verdict = classifyExternalUrl(dest.href, window.location.origin);
  if (!verdict.safe) {
    ev.preventDefault();
    ev.stopPropagation();
    emit({
      type: "link-suspicious",
      url: verdict.url,
      verdict,
      proceed: () => {
        window.location.assign(verdict.url);
      },
    });
  }
}

function onGestureEvent(ev: Event): void {
  if (ev.isTrusted) noteGesture();
}

/* ------------------------------ install ------------------------------ */

export function enablePrivacyShield(): void {
  if (active || typeof window === "undefined") return;

  originals = {
    fetch: window.fetch.bind(window),
    xhrOpen: XMLHttpRequest.prototype.open,
    xhrSend: XMLHttpRequest.prototype.send,
    beacon: navigator.sendBeacon.bind(navigator),
    open: window.open.bind(window),
    eventSource: window.EventSource,
  };

  /* --- 1. fetch --- */
  window.fetch = function patchedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const raw =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : (input as Request).url;
    if (shouldBlockRequest(raw)) {
      const host = requestHost(raw)?.host ?? raw;
      emit({ type: "tracker-blocked", host });
      return Promise.reject(new DOMException("Blocked by CINEMA+ Privacy Shield", "AbortError"));
    }
    return (originals as Originals).fetch(input as RequestInfo, init);
  };

  /* --- 2. XMLHttpRequest --- */
  XMLHttpRequest.prototype.open = function patchedOpen(
    this: XMLHttpRequest & { [XHR_URL]?: string; [XHR_BLOCKED]?: boolean },
    method: string,
    url: string | URL,
    ...rest: unknown[]
  ) {
    const raw = typeof url === "string" ? url : url.href;
    this[XHR_URL] = raw;
    this[XHR_BLOCKED] = shouldBlockRequest(raw);
    return (originals as Originals).xhrOpen.call(
      this,
      method,
      url as string,
      ...(rest as [boolean, string?, string?]),
    );
  };
  XMLHttpRequest.prototype.send = function patchedSend(
    this: XMLHttpRequest & { [XHR_URL]?: string; [XHR_BLOCKED]?: boolean },
    body?: Document | XMLHttpRequestBodyInit | null,
  ) {
    if (this[XHR_BLOCKED]) {
      const host = requestHost(this[XHR_URL] ?? "")?.host ?? "";
      emit({ type: "tracker-blocked", host });
      return;
    }
    return (originals as Originals).xhrSend.call(this, body as XMLHttpRequestBodyInit);
  };

  /* --- 3. sendBeacon --- */
  navigator.sendBeacon = function patchedBeacon(url: string | URL, data?: BodyInit | null) {
    const raw = typeof url === "string" ? url : url.href;
    if (shouldBlockRequest(raw)) {
      const host = requestHost(raw)?.host ?? raw;
      emit({ type: "tracker-blocked", host });
      return false;
    }
    return (originals as Originals).beacon(raw, data as BodyInit);
  };

  /* --- 4. EventSource (streaming analytics beacons) --- */
  if (originals.eventSource) {
    const PatchedEventSource = function (
      this: unknown,
      url: string | URL,
      config?: EventSourceInit,
    ) {
      const raw = typeof url === "string" ? url : url.href;
      if (shouldBlockRequest(raw)) {
        const host = requestHost(raw)?.host ?? raw;
        emit({ type: "tracker-blocked", host });
        throw new DOMException("Blocked by CINEMA+ Privacy Shield", "AbortError");
      }
      return new (originals as Originals).eventSource(raw, config);
    } as unknown as typeof EventSource;
    PatchedEventSource.prototype = originals.eventSource.prototype;
    Object.defineProperty(PatchedEventSource, "name", { value: "EventSource" });
    window.EventSource = PatchedEventSource;
  }

  /* --- 5. pop-up shield (window.open) --- */
  window.open = function patchedOpen(
    url?: string | URL,
    target?: string,
    features?: string,
  ): Window | null {
    const raw = String(url ?? "");
    const verdict = classifyExternalUrl(raw || window.location.href, window.location.origin);
    if (!verdict.safe) {
      emit({ type: "popup-suspicious", url: verdict.url, verdict });
      return null;
    }
    if (!gestureActive()) {
      emit({ type: "popup-blocked", url: verdict.url });
      return null;
    }
    return (originals as Originals).open(verdict.url, target, features);
  };

  /* --- 6. external navigation guard --- */
  document.addEventListener("click", onDocumentClick, true);
  for (const ev of ["pointerdown", "keydown", "touchstart"] as const) {
    window.addEventListener(ev, onGestureEvent, { capture: true, passive: true });
  }

  active = true;
}

export function disablePrivacyShield(): void {
  if (!active || !originals || typeof window === "undefined") return;

  window.fetch = originals.fetch;
  XMLHttpRequest.prototype.open = originals.xhrOpen;
  XMLHttpRequest.prototype.send = originals.xhrSend;
  navigator.sendBeacon = originals.beacon;
  window.open = originals.open;
  window.EventSource = originals.eventSource;

  document.removeEventListener("click", onDocumentClick, true);
  for (const ev of ["pointerdown", "keydown", "touchstart"] as const) {
    window.removeEventListener(ev, onGestureEvent, { capture: true } as EventListenerOptions);
  }

  originals = null;
  active = false;
}
