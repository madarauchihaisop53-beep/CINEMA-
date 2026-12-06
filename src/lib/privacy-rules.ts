/**
 * CINEMA+ Privacy Shield — pure matching rules (no DOM, fully unit-testable).
 *
 * Tracker blocklist: curated snapshot of the most common third-party trackers
 * from two reputable, maintained public privacy rule sets:
 *   - EasyPrivacy (https://easylist.to — the de-facto privacy filter list)
 *   - DuckDuckGo Tracker Radar (https://github.com/duckduckgo/tracker-radar)
 * Only well-known tracking infrastructure is listed. Content and playback
 * hosts (TMDb, Nxsha) are never listed. Matching is host-suffix based and
 * only ever applied to third-party requests made from our own document.
 */

/* ------------------------------- Trackers ------------------------------- */

/** Known tracker domains (registrable domains). Sub-domains match too. */
export const TRACKER_DOMAINS: readonly string[] = [
  // --- Google ads / analytics / tag management ---
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "google-analytics.com",
  "googletagmanager.com",
  "googletagservices.com",
  "googleoptimize.com",
  "adservice.google.com",
  "pagead2.googlesyndication.com",
  "fundingchoicesmessages.google.com",
  // --- Meta / social widgets ---
  "connect.facebook.net",
  "facebook.net",
  "facebook.com",
  "an.facebook.com",
  "pixel.facebook.com",
  "ads.linkedin.com",
  "snap.licdn.com",
  "analytics.twitter.com",
  "static.ads-twitter.com",
  // --- Microsoft / Bing / Clarity ---
  "bat.bing.com",
  "clarity.ms",
  "c.bing.com",
  // --- Analytics & product telemetry ---
  "segment.io",
  "segment.com",
  "amplitude.com",
  "mixpanel.com",
  "heap.io",
  "heapanalytics.com",
  "matomo.cloud",
  "piwik.pro",
  "kissmetrics.io",
  "crazyegg.com",
  "clicktale.net",
  "contentsquare.net",
  "fullstory.com",
  "logrocket.com",
  "logrocket.io",
  "smartlook.com",
  "hotjar.com",
  "hotjar.io",
  "mouseflow.com",
  "luckyorange.com",
  "canddi.com",
  "chartbeat.com",
  "chartbeat.net",
  "gumgum.com",
  "yandex.ru",
  "yandex.com",
  "mc.yandex.ru",
  "metrika.yandex.com",
  "baidu.com",
  "hm.baidu.com",
  "cnzz.com",
  "umeng.com",
  "growingio.com",
  "sentry.io", // error telemetry — blocked as third-party tracker
  "bugsnag.com",
  // --- A/B testing & personalization ---
  "optimizely.com",
  "visualwebsiteoptimizer.com",
  "vwo.com",
  "abtasty.com",
  "kameleoon.com",
  "convert.com",
  "dynamic-yield.com",
  // --- Adobe / Oracle / Salesforce marketing clouds ---
  "demdex.net",
  "everesttech.net",
  "omtrdc.net",
  "2o7.net",
  "bluekai.com",
  "bluekai.net",
  "krxd.net",
  "rlcdn.com",
  "agkn.com",
  "exelator.com",
  "bluecava.com",
  "agof.de",
  "omnitagjs.com",
  "ads.yahoo.com",
  "advertising.com",
  // --- Ad exchanges / SSPs ---
  "criteo.com",
  "criteo.net",
  "pubmatic.com",
  "rubiconproject.com",
  "openx.net",
  "openx.com",
  "casalemedia.com",
  "indexww.com",
  "bidswitch.net",
  "smartadserver.com",
  "sharethrough.com",
  "teads.tv",
  "teads.com",
  "33across.com",
  "media.net",
  "revcontent.com",
  "mgid.com",
  "outbrain.com",
  "taboola.com",
  "taboolasyndication.com",
  "zedo.com",
  "adnxs.com",
  "adsrvr.org",
  "adroll.com",
  "adtech.de",
  "adform.net",
  "adsafeprotected.com",
  "moatads.com",
  "moat.com",
  "doubleverify.com",
  "serving-sys.com",
  "simpli.fi",
  "quantserve.com",
  "quantcast.com",
  "scorecardresearch.com",
  "voicefive.com",
  "imrworldwide.com",
  "improvedigital.com",
  "lijit.com",
  "sovrn.com",
  "spotxchange.com",
  "spotx.tv",
  "springserve.com",
  "themediagrid.com",
  "tribalfusion.com",
  "yieldmo.com",
  "yieldmanager.com",
  "adcolony.com",
  "applovin.com",
  "appnext.com",
  "inmobi.com",
  "unityads.unity3d.com",
  "vungle.com",
  "tapjoy.com",
  "ironsrc.com",
  "supersonicads.com",
  "chartboost.com",
  "mopub.com",
  "narrativ.com",
  "popads.net",
  "popcash.net",
  "propellerads.com",
  "adsterra.com",
  "hilltopads.net",
  // --- Email / pixel / fingerprinting infrastructure ---
  "omappapi.com",
  "ml314.com",
  "rlcdn.com",
  "tapad.com",
  "bombora.com",
  "dstillery.com",
  "neustar.biz",
  "api.fpjs.io",
  "fpjs.io",
  "fingerprint.com",
  "threatmetrix.com",
  // --- Consent / CMP trackers ---
  "onetrust.com",
  "cookielaw.org",
  "quantcast.mgr.consensu.org",
  "usercentrics.eu",
];

const TRACKER_SET = new Set(TRACKER_DOMAINS.map((d) => d.toLowerCase()));

/** True when `host` is, or is a sub-domain of, a listed tracker domain. */
export function isTrackerHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (!h || TRACKER_SET.has(h)) return TRACKER_SET.has(h);
  // suffix match: "stats.google-analytics.com" → "google-analytics.com"
  let idx = h.indexOf(".");
  while (idx !== -1) {
    if (TRACKER_SET.has(h.slice(idx + 1))) return true;
    idx = h.indexOf(".", idx + 1);
  }
  return false;
}

/* ---------------------------- Site heuristics ---------------------------- */

/** Hosts that are always allowed (content + playback + first-party). */
export const ALWAYS_ALLOWED_HOSTS: readonly string[] = [
  "themoviedb.org",
  "tmdb.org",
  "nxsha.space",
  "vercel.app",
  "vercel-dns.com",
  "github.com",
  "githubusercontent.com",
];

function hostMatches(host: string, list: readonly string[]): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  return list.some((d) => h === d || h.endsWith(`.${d}`));
}

export function isAlwaysAllowedHost(host: string): boolean {
  return hostMatches(host, ALWAYS_ALLOWED_HOSTS);
}

/**
 * Rough same-site check: equal hosts, sub-domain relations, or equal
 * registrable domain (last two labels; good enough for this app's hosts).
 */
export function isSameSite(hostA: string, hostB: string): boolean {
  const a = hostA.toLowerCase().replace(/\.$/, "");
  const b = hostB.toLowerCase().replace(/\.$/, "");
  if (!a || !b) return true;
  if (a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`)) return true;
  const reg = (h: string) => h.split(".").slice(-2).join(".");
  return reg(a) === reg(b);
}

export function isThirdPartyHost(host: string, selfHost: string): boolean {
  return !isSameSite(host, selfHost);
}

/* ------------------------- External URL verdicts ------------------------- */

export interface UrlVerdict {
  url: string;
  safe: boolean;
  reasons: string[];
}

const SUSPICIOUS_HOST_PATTERNS: RegExp[] = [
  /login[-.]?verify/i,
  /verify[-.]?account/i,
  /account[-.]?update/i,
  /secure[-.]?update/i,
  /password[-.]?reset[-.]?\d/i,
  /wallet[-.]?connect/i,
  /claim[-.]?(prize|reward|gift|bonus)/i,
  /(free|win)[-.]?(gift|prize|iphone|crypto|btc|bonus)/i,
  /giveaway/i,
  /airdrop/i,
  /free[-.]?robux/i,
];

const IP_HOST = /^\d{1,3}(\.\d{1,3}){3}$/;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Verifies a navigation/popup destination. Flags non-https, IP-literal,
 * userinfo@ tricks, punycode (homograph bait) and known phishing patterns.
 * Conservative by design: normal production links pass untouched.
 */
export function classifyExternalUrl(raw: string, selfOrigin: string): UrlVerdict {
  const reasons: string[] = [];
  let url: URL;
  try {
    url = new URL(raw, selfOrigin);
  } catch {
    return { url: String(raw), safe: false, reasons: ["unparseable-url"] };
  }

  const protocol = url.protocol.toLowerCase();
  if (protocol === "javascript:" || protocol === "data:" || protocol === "vbscript:") {
    return { url: url.href, safe: false, reasons: ["dangerous-scheme"] };
  }
  if (protocol !== "https:" && protocol !== "http:" && protocol !== "mailto:") {
    return { url: url.href, safe: false, reasons: ["uncommon-scheme"] };
  }

  const host = url.hostname.toLowerCase();
  const isLocal = LOCAL_HOSTS.has(host) || host.endsWith(".local");
  if (protocol === "http:" && !isLocal) reasons.push("insecure-http");
  if (url.username || url.password) reasons.push("embedded-credentials");
  if (IP_HOST.test(host) && !isLocal) reasons.push("ip-literal-host");
  if (host.split(".").some((label) => label.startsWith("xn--"))) reasons.push("punycode-host");
  if (host.split(".").filter(Boolean).length > 5) reasons.push("excessive-subdomains");
  for (const re of SUSPICIOUS_HOST_PATTERNS) {
    if (re.test(host)) {
      reasons.push("phishing-pattern");
      break;
    }
  }

  return { url: url.href, safe: reasons.length === 0, reasons };
}
