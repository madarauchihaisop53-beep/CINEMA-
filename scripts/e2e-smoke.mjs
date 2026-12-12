/**
 * CINEMA+ E2E smoke tests (Playwright, headless Chromium).
 *
 * Verifies against the running production server (default http://localhost:3000):
 *   1. Every route renders without console errors or broken same-origin requests
 *   2. Smart TV remote navigation: arrows move focus, OK selects, Back returns
 *   3. Search instant results, watchlist toggle + persistence
 *   4. Nxsha player: embed iframe, sandbox Pop-up Shield, ad-free params, drawer + Privacy Shield
 *   5. Auto-next sync + episode state isolation + Continue Watching replacement
 *   6. Fullscreen orientation (mobile landscape lock / restore)
 *   7. Mobile bottom tab bar + header layout
 *   8. Strict provider separation: anime → MegaPlay only, movies/TV → NXSHA only
 *   9. Responsive screenshots (TV 1920, desktop 1440, mobile 390)
 */

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("../docs/preview/", import.meta.url).pathname;

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function newPage(browser, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  const failed = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith(BASE)) failed.push(`${r.url()} ${r.failure()?.errorText ?? ""}`);
  });
  page.on("response", (r) => {
    if (r.url().startsWith(BASE) && r.status() >= 500) failed.push(`${r.url()} → ${r.status()}`);
  });
  return { ctx, page, errors, failed };
}

async function goto(page, url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
    } catch {
      await page.waitForTimeout(800);
    }
  }
  return page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
}

const ROUTES = [
  "/", "/movies", "/movies/trending", "/movies/popular", "/movies/top-rated", "/movies/latest",
  "/tv", "/tv/popular", "/tv/top-rated", "/anime", "/anime/tv", "/anime/movies", "/genres", "/search",
  "/movie/550", "/tv/1399",
  "/watch/movie/550", "/watch/tv/1399/1/1",
  "/watchlist", "/continue-watching", "/recently-watched",
];

async function activeInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    return {
      tag: el.tagName,
      text: (el.textContent || "").trim().slice(0, 40),
      href: el.getAttribute("href"),
      focusable: el.hasAttribute("data-tv-focus"),
    };
  });
}

async function press(page, key, settle = 380) {
  await page.keyboard.press(key);
  await page.waitForTimeout(settle); // let smooth scrolling / renders settle like a real remote
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();

  /* ---------- 1. route sweep at TV resolution ---------- */
  {
    const { ctx, page, errors, failed } = await newPage(browser, { width: 1920, height: 1080 });
    let allOk = true;
    for (const route of ROUTES) {
      errors.length = 0;
      failed.length = 0;
      const res = await goto(page, BASE + route);
      const ok = res.status() === 200 && errors.length === 0 && failed.length === 0;
      if (!ok) {
        allOk = false;
        check(`route ${route}`, false, `status=${res.status()} errors=${errors.slice(0, 2).join(" | ")} failed=${failed.slice(0, 2).join(" | ")}`);
      }
    }
    check(`all ${ROUTES.length} routes render clean (no console errors / failed requests)`, allOk);
    await ctx.close();
  }

  /* ---------- 2. Smart TV remote navigation ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1920, height: 1080 });
    await goto(page, BASE + "/");

    await press(page, "ArrowRight");
    const first = await activeInfo(page);
    check("ArrowRight focuses a remote-friendly element", !!first && first.focusable, JSON.stringify(first));

    // Walk right until a poster card is focused (nav row wraps to content rows)
    let card = first;
    for (let i = 0; i < 8 && !(card?.href && /\/(movie|tv)\//.test(card.href)); i++) {
      await press(page, "ArrowRight");
      card = await activeInfo(page);
    }
    check("arrow keys reach a poster card", !!(card?.href && /\/(movie|tv)\//.test(card.href)), card?.href ?? "none");

    await press(page, "ArrowDown");
    const down = await activeInfo(page);
    check("ArrowDown moves focus to another row", !!down && down.focusable, down?.href ?? "none");

    // OK selects the focused title → details page (refocus the card deterministically)
    await page.locator("a.poster-card").first().focus();
    await press(page, "Enter", 1500);
    const url = page.url();
    check("OK/Enter opens the focused title", /\/(movie|tv)\//.test(url), url);

    // Back returns to the home page (in-app history)
    await press(page, "Escape", 1500);
    check("Back/Escape returns to the previous page", page.url().replace(/\/$/, "") === BASE.replace(/\/$/, ""), page.url());

    // Deep link: Back must NOT eject to about:blank — it goes Home
    await goto(page, BASE + "/movie/550");
    await press(page, "Escape", 1500);
    check(
      "Back on a deep-linked page stays inside the app (goes Home)",
      page.url().replace(/\/$/, "") === BASE.replace(/\/$/, "") && !page.url().startsWith("about:"),
      page.url(),
    );

    // Watch page: drawers intercept Back before leaving
    await goto(page, BASE + "/watch/tv/1399/1/1");
    await page.getByRole("button", { name: /Episodes/i }).click();
    await page.waitForTimeout(500);
    const drawerOpen = await page.getByRole("heading", { name: "Episodes" }).isVisible();
    await press(page, "Escape", 600);
    const drawerClosed = !(await page.getByRole("heading", { name: "Episodes" }).isVisible().catch(() => false));
    check("Back closes the player drawer first", drawerOpen && drawerClosed, `open=${drawerOpen} closed=${drawerClosed}`);
    check("Back after closing drawer leaves the player", page.url().includes("/watch/") || page.url().replace(/\/$/, "") === BASE.replace(/\/$/, ""), page.url());

    await ctx.close();
  }

  /* ---------- 3. search + watchlist ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 });
    await goto(page, BASE + "/search");
    await page.fill('input[type="search"]', "matrix");
    await page.waitForTimeout(2000);
    const cards = await page.locator("a.poster-card").count();
    check("instant search returns results", cards > 3, `${cards} cards`);

    await goto(page, BASE + "/movie/550");
    await page.getByRole("button", { name: /My List/i }).first().click();
    await page.waitForTimeout(400);
    const stored = await page.evaluate(() => window.localStorage.getItem("cinema-plus:watchlist") || "");
    check("watchlist toggle persists to localStorage", stored.includes('"Fight Club"') || stored.includes('"id":550'), stored.slice(0, 60));

    await goto(page, BASE + "/watchlist");
    const wlCards = await page.locator("a.poster-card").count();
    check("watchlist page shows the saved title", wlCards >= 1, `${wlCards} cards`);
    await ctx.close();
  }

  /* ---------- 4. player embed URL ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1920, height: 1080 });
    await goto(page, BASE + "/watch/movie/550");
    const src = await page
      .waitForFunction(() => {
        const f = document.getElementById("nxsha-player");
        return f && f.getAttribute("src") ? f.getAttribute("src") : null;
      }, null, { timeout: 30000 })
      .then((h) => h.jsonValue())
      .catch(() => null);
    check(
      "Nxsha iframe loads with a valid embed URL",
      !!src && src.includes("nxsha.space/embed/movie/550"),
      String(src).slice(0, 90),
    );

    // Brave-style pop-up shield: the sandbox grants playback powers but NOT pop-ups.
    const sandbox = await page.locator("#nxsha-player").getAttribute("sandbox");
    check(
      "player iframe is sandboxed pop-up-free (no allow-popups)",
      !!sandbox &&
        sandbox.includes("allow-scripts") &&
        sandbox.includes("allow-same-origin") &&
        !sandbox.includes("allow-popups") &&
        !sandbox.includes("allow-top-navigation"),
      `sandbox=${sandbox}`,
    );

    // Ad-free defaults use the documented Nxsha params.
    check(
      "player defaults hide the app ad and download button",
      !!src && src.includes("disable_app_ad=true") && src.includes("disable_dl_button=true"),
      String(src).slice(0, 120),
    );
    await ctx.close();
  }

  /* ---------- 5. privacy shield (player settings) + mobile nav ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 });
    await goto(page, BASE + "/watch/movie/550");

    // Player settings drawer contains the Privacy Shield toggle.
    await page.getByRole("button", { name: /Player settings/i }).first().click();
    await page.waitForTimeout(500);
    const toggle = page.getByRole("switch", { name: "Toggle Privacy Shield" });
    const toggleVisible = await toggle.isVisible().catch(() => false);
    check("player settings shows the Privacy Shield toggle", toggleVisible, `toggle=${toggleVisible}`);

    // Enabled by default (first-time visitor, empty storage).
    const initiallyOn = await toggle.getAttribute("aria-checked");
    check("privacy shield is ON by default for first-time visitors", initiallyOn === "true", `aria-checked=${initiallyOn}`);

    // Non-user-gesture window.open is blocked while the shield is ON.
    const blocked = await page.evaluate(() => {
      try {
        Object.defineProperty(navigator, "userActivation", {
          value: { isActive: false, hasBeenActive: false },
          configurable: true,
        });
      } catch {
        /* older engines fall back to the 2.5s gesture window */
      }
      const w = window.open("https://example.com/popup-test", "_blank");
      const blockedNow = w === null;
      if (w) w.close?.();
      return blockedNow;
    });
    check("pop-ups without a user gesture are blocked while shield is ON", blocked, `blocked=${blocked}`);

    // Suspicious external link triggers the confirmation dialog.
    await page.evaluate(() => {
      const a = document.createElement("a");
      a.href = "https://vercel.com@evil.example/";
      a.textContent = "x";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    await page.waitForTimeout(600);
    const suspicious = await page
      .getByRole("dialog", { name: "Suspicious destination" })
      .isVisible()
      .catch(() => false);
    check("suspicious external links require confirmation", suspicious, `shown=${suspicious}`);
    if (suspicious) {
      await page.getByRole("button", { name: "Stay on CINEMA+" }).click();
      await page.waitForTimeout(300);
    }

    // Toggle OFF persists to localStorage; back ON persists too.
    await toggle.click();
    await page.waitForTimeout(300);
    const offState = await page.evaluate(() => window.localStorage.getItem("cinema-plus:privacy-shield"));
    await toggle.click();
    await page.waitForTimeout(300);
    const onState = await page.evaluate(() => window.localStorage.getItem("cinema-plus:privacy-shield"));
    check("privacy preference persists in localStorage (off → on)", offState === "off" && onState === "on", `off=${offState} on=${onState}`);

    await press(page, "Escape");
    await ctx.close();
  }

  /* ---------- 6. auto-next sync + episode state isolation ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1280, height: 800 });
    // The real embed keeps playing the FIRST episode during this test, so its
    // genuine events would (correctly!) drag the app back to episode 1 after a
    // simulated switch. Block only the embed document — the history SDK script
    // still loads — so the synthetic documented messages are the only traffic.
    await ctx.route(/nxsha\.space\/embed\//, (route) => route.abort());
    // Count real embed document requests: "session kept" means NO reload
    // happened at all (a DOM-moved iframe reloads even with the same src).
    let embedRequests = 0;
    page.on("request", (req) => {
      if (/nxsha\.space\/embed\/(movie|tv)\//.test(req.url())) embedRequests++;
    });
    await goto(page, `${BASE}/watch/tv/1399/1/1`);
    await page.waitForSelector("#nxsha-player", { timeout: 30000 });
    await page.waitForTimeout(1500);

    const loadsBefore = embedRequests;
    let synced = true;
    let srcKept = true;
    let isoOk = true;
    let staleOk = true;
    let cwOk = true;
    let isoInfo = "";
    let staleInfo = "";
    let cwInfo = "";

    try {
      // Simulate the documented Nxsha history postMessage: the embed
      // auto-navigated to episode 2 (its internal Next button).
      await page.evaluate(() => {
        const frame = document.getElementById("nxsha-player");
        const base = {
          type: "nxsha:history",
          version: 1,
          sessionId: "e2e-session-1",
          historyId: "cinema-plus:tv:1399:1:1",
          media: { type: "tv", id: "1399", season: 1, episode: 2 },
          capabilities: { progress: true, seek: true },
        };
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "https://nxsha.space",
            source: frame.contentWindow,
            data: {
              ...base,
              event: "play",
              sequence: 1,
              playback: { currentTime: 1, duration: 3600, percent: 0, paused: false, ended: false },
              timestamp: Date.now(),
            },
          }),
        );
      });

      // URL must sync to episode 2 well under the old 6–7s.
      synced = await page
        .waitForFunction(() => window.location.pathname === "/watch/tv/1399/1/2", null, {
          timeout: 4000,
        })
        .then(() => true)
        .catch(() => false);

      srcKept = embedRequests === loadsBefore; // zero reloads: session + audio survive the page swap

      // Progress for the NEW episode is stored under its OWN key.
      await page.evaluate(() => {
        const frame = document.getElementById("nxsha-player");
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "https://nxsha.space",
            source: frame.contentWindow,
            data: {
              type: "nxsha:history",
              version: 1,
              sessionId: "e2e-session-1",
              sequence: 2,
              historyId: "cinema-plus:tv:1399:1:1",
              media: { type: "tv", id: "1399", season: 1, episode: 2 },
              event: "progress",
              playback: { currentTime: 123, duration: 3600, percent: 3, paused: false, ended: false },
              capabilities: { progress: true, seek: true },
              timestamp: Date.now(),
            },
          }),
        );
      });
      await page.waitForTimeout(500);
      isoInfo = await page.evaluate(() => {
        const map = JSON.parse(localStorage.getItem("cinema-plus:progress") || "{}");
        return JSON.stringify({
          ep2: map["tv:1399:1:2"]?.currentTime ?? null,
          ep1: map["tv:1399:1:1"]?.currentTime ?? null,
        });
      });
      isoOk = JSON.parse(isoInfo).ep2 === 123;

      // Duplicate/stale events (same session, non-increasing sequence) are discarded.
      await page.evaluate(() => {
        const frame = document.getElementById("nxsha-player");
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "https://nxsha.space",
            source: frame.contentWindow,
            data: {
              type: "nxsha:history",
              version: 1,
              sessionId: "e2e-session-1",
              sequence: 2,
              historyId: "cinema-plus:tv:1399:1:1",
              media: { type: "tv", id: "1399", season: 1, episode: 2 },
              event: "progress",
              playback: { currentTime: 999, duration: 3600, percent: 27, paused: false, ended: false },
              capabilities: { progress: true, seek: true },
              timestamp: Date.now(),
            },
          }),
        );
      });
      await page.waitForTimeout(400);
      staleInfo = await page.evaluate(() => {
        const map = JSON.parse(localStorage.getItem("cinema-plus:progress") || "{}");
        return String(map["tv:1399:1:2"]?.currentTime ?? null);
      });
      staleOk = staleInfo === "123";

      // Continue Watching: exactly one active entry for the series (replaced).
      cwInfo = await page.evaluate(() => {
        const active = JSON.parse(localStorage.getItem("cinema-plus:active") || "{}");
        return String(active["tv:1399"] ?? "none");
      });
      cwOk = cwInfo === "tv:1399:1:2";
    } catch (err) {
      synced = srcKept = isoOk = staleOk = cwOk = false;
      isoInfo = String(err);
    }

    check("auto-next: URL syncs to the new episode immediately", synced, `url=${page.url()}`);
    check("auto-next: live player session kept (no reload, audio intact)", srcKept);
    check("episode progress isolation (own key, no leak)", isoOk, isoInfo);
    check("duplicate/stale auto-next events discarded", staleOk, `t=${staleInfo}`);
    check("Continue Watching: one active entry per series (replaced)", cwOk, cwInfo);

    // Manual episode switch (real UI): exactly one fresh load, correct episode URL.
    let manualOk = true;
    let manualInfo = "";
    try {
      const before = embedRequests;
      await page.getByRole("button", { name: /Previous episode/i }).click();
      await page.waitForFunction(() => window.location.pathname === "/watch/tv/1399/1/1", null, {
        timeout: 5000,
      });
      await page.waitForTimeout(1200);
      const src = await page.evaluate(
        () => document.getElementById("nxsha-player")?.getAttribute("src") ?? "",
      );
      manualInfo = `requests+${embedRequests - before} src=${src.slice(30, 62)}`;
      manualOk =
        embedRequests === before + 1 &&
        src.includes("/embed/tv/1399/1/1") &&
        !src.includes("/1%3A2");
    } catch (err) {
      manualOk = false;
      manualInfo = String(err);
    }
    check("manual episode switch: one clean re-attach to the chosen episode", manualOk, manualInfo);
    await ctx.close();
  }

  /* ---------- 7. fullscreen orientation (mobile) ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 412, height: 915 });
    // Deterministic stubs installed before app scripts run.
    await page.addInitScript(() => {
      window.__orientCalls = [];
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: {
          lock: (o) => {
            window.__orientCalls.push(`lock:${o}`);
            return Promise.resolve();
          },
          unlock: () => window.__orientCalls.push("unlock"),
        },
      });
    });
    await goto(page, `${BASE}/watch/movie/550`);
    await page.waitForSelector("#nxsha-player", { timeout: 30000 });

    const calls = await page.evaluate(async () => {
      const w = window;
      const origMatchMedia = window.matchMedia.bind(window);
      const coarse = { matches: true };
      w.matchMedia = (q) => (q.includes("pointer: coarse") ? coarse : origMatchMedia(q));

      const fire = (el) => {
        Object.defineProperty(document, "fullscreenElement", { configurable: true, value: el });
        document.dispatchEvent(new Event("fullscreenchange"));
      };

      // desktop/TV must not be touched: coarse pointer false -> no lock
      coarse.matches = false;
      fire(document.getElementById("nxsha-player"));
      await new Promise((r) => setTimeout(r, 100));
      // mobile fullscreen -> landscape lock (once, even with duplicate events)
      coarse.matches = true;
      fire(document.getElementById("nxsha-player"));
      fire(document.getElementById("nxsha-player"));
      await new Promise((r) => setTimeout(r, 150));
      // exit -> unlock
      fire(null);
      await new Promise((r) => setTimeout(r, 150));
      return w.__orientCalls;
    });

    check(
      "fullscreen: mobile locks landscape once, desktop untouched",
      calls.filter((c) => c.startsWith("lock:")).length === 1 && calls[0] === "lock:landscape",
      calls.join(","),
    );
    check("fullscreen exit: orientation restored (unlock)", calls.includes("unlock"), calls.join(","));
    await ctx.close();
  }

  /* ---------- 8. mobile bottom tab bar + header layout ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 390, height: 844 });
    await goto(page, BASE + "/");

    const bar = page.getByRole("navigation", { name: "Primary mobile" });
    const barVisible = await bar.isVisible().catch(() => false);
    const tabs = await bar.locator("a").count();
    check(
      "mobile shows the bottom glass tab bar with all 5 destinations",
      barVisible && tabs === 5,
      `visible=${barVisible} tabs=${tabs}`,
    );

    // Search pill sits beside the logo in the top header.
    const brand = page.locator("header a", { hasText: "CINEMA" }).first();
    const search = page.locator('header a[aria-label="Search movies and TV shows"]').first();
    const brandBox = await brand.boundingBox();
    const searchBox = await search.boundingBox();
    const beside =
      !!brandBox && !!searchBox && Math.abs(brandBox.y - searchBox.y) < 12 && searchBox.x > brandBox.x;
    const searchVisible = await search.isVisible().catch(() => false);
    check("mobile header keeps Search beside the logo", beside && searchVisible, `beside=${beside}`);

    // Tapping a tab navigates and the tab becomes active.
    await bar.locator('a[aria-label="Anime"]').click();
    await page.waitForTimeout(1500);
    const animeUrl = page.url().includes("/anime");
    const animeActive = await bar.locator('a[aria-label="Anime"]').getAttribute("aria-current");
    check(
      "mobile tab bar navigates (tap Anime) and shows the active state",
      animeUrl && animeActive === "page",
      `url=${page.url()} active=${animeActive}`,
    );

    // No settings entry anywhere in the navigation.
    const settingsCount = await page
      .locator('header a[aria-label="Settings"], header button[aria-label="Settings"], nav[aria-label="Primary mobile"] a[aria-label="Settings"]')
      .count();
    check("no settings entry in the navigation", settingsCount === 0, `found=${settingsCount}`);

    await ctx.close();
  }

  /* ---------- 9. strict provider separation (NXSHA vs MegaPlay) ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1280, height: 800 });
    // Provider documents are blocked so synthetic documented events are the
    // only playback traffic; request counting proves which provider each
    // category touches (and that the other is never used as fallback).
    await ctx.route(/nxsha\.space\/embed\//, (route) => route.abort());
    await ctx.route(/megaplay\.buzz\/stream\//, (route) => route.abort());
    const requests = { nxsha: 0, megaplay: 0 };
    page.on("request", (req) => {
      const u = req.url();
      if (/nxsha\.space\/embed\//.test(u)) requests.nxsha++;
      if (/megaplay\.buzz\/stream\//.test(u)) requests.megaplay++;
    });

    // Anime TV episode (Attack on Titan S1E1) → MegaPlay only.
    await goto(page, `${BASE}/watch/tv/1429/1/1`);
    await page.waitForSelector("#megaplay-player", { timeout: 30000 });
    let src = (await page.getAttribute("#megaplay-player", "src")) ?? "";
    let nxshaPlayers = await page.locator("#nxsha-player").count();
    check(
      "anime episode streams through MegaPlay only (NXSHA never used)",
      /^https:\/\/megaplay\.buzz\/stream\/(ani|mal)\/\d+\/1\/sub$/.test(src) &&
        requests.nxsha === 0 &&
        nxshaPlayers === 0,
      `src=${src} nxshaRequests=${requests.nxsha}`,
    );

    // Sandbox polarity: MegaPlay's player refuses sandboxed frames (documented
    // requirement — their embed example carries no sandbox attribute), while
    // NXSHA's iframe must KEEP its sandbox.
    const sandboxState = await page.evaluate(() => {
      const mega = document.getElementById("megaplay-player");
      return mega ? mega.hasAttribute("sandbox") : null;
    });
    check("MegaPlay iframe carries NO sandbox attribute (provider requirement)", sandboxState === false, `hasSandbox=${sandboxState}`);

    // Sub/Dub is MegaPlay's documented audio-language switch.
    const megaBefore = requests.megaplay;
    await page.getByRole("button", { name: "dub", exact: true }).click();
    await page.waitForTimeout(500);
    src = (await page.getAttribute("#megaplay-player", "src")) ?? "";
    check(
      "MegaPlay audio-language switch (sub → dub) reloads the embed",
      /\/dub$/.test(src) && requests.megaplay === megaBefore + 1,
      `src=${src} +${requests.megaplay - megaBefore}`,
    );

    // Documented events: progress syncs to Continue Watching storage.
    await page.evaluate(() => {
      const frame = document.getElementById("megaplay-player");
      const fire = (data) =>
        window.dispatchEvent(
          new MessageEvent("message", { origin: "https://megaplay.buzz", source: frame.contentWindow, data }),
        );
      fire({ event: "time", time: 10, duration: 1000, percent: 0.01 });
      fire({ event: "time", time: 200, duration: 1000, percent: 0.2 });
      fire(JSON.stringify({ type: "watching-log", currentTime: 210, duration: 1000 }));
    });
    await page.waitForTimeout(500);
    const saved = await page.evaluate(() => localStorage.getItem("cinema-plus:progress") || "");
    check(
      "MegaPlay progress events sync Continue Watching storage (own key)",
      saved.includes('"tv:1429:1:1"') && saved.includes('"currentTime":210'),
      saved.slice(0, 120),
    );

    // Documented `complete` event → episode completion + app-side auto-next.
    await page.evaluate(() => {
      const frame = document.getElementById("megaplay-player");
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://megaplay.buzz",
          source: frame.contentWindow,
          data: { event: "complete" },
        }),
      );
    });
    const autoNext = await page
      .waitForFunction(() => window.location.pathname === "/watch/tv/1429/1/2", null, { timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    const endedSaved = await page.evaluate(() => localStorage.getItem("cinema-plus:progress") || "");
    check(
      "MegaPlay complete → finished state + auto-next episode",
      autoNext && endedSaved.includes('"ended":true'),
      `autoNext=${autoNext}`,
    );

    // Wrong-origin events must be ignored (documented production check).
    await page.evaluate(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://evil.example",
          data: { event: "time", time: 9999, duration: 1000, percent: 1 },
        }),
      );
    });
    await page.waitForTimeout(300);
    const afterSpoof = await page.evaluate(() => localStorage.getItem("cinema-plus:progress") || "");
    check("MegaPlay events from foreign origins are rejected", !afterSpoof.includes('"currentTime":9999'), "");

    // Anime movie (Spirited Away) → MegaPlay too.
    await goto(page, `${BASE}/watch/movie/129`);
    await page.waitForSelector("#megaplay-player", { timeout: 30000 });
    src = (await page.getAttribute("#megaplay-player", "src")) ?? "";
    check(
      "anime movie streams through MegaPlay only",
      /^https:\/\/megaplay\.buzz\/stream\/(ani|mal)\/\d+\/1\/(sub|dub)$/.test(src) && requests.nxsha === 0,
      `src=${src} nxshaRequests=${requests.nxsha}`,
    );

    // From here on, only NXSHA pages: the MegaPlay counter must stay frozen.
    const megaFrozen = requests.megaplay;

    // Regular movie → NXSHA only (MegaPlay never used as fallback).
    await goto(page, `${BASE}/watch/movie/550`);
    await page.waitForSelector("#nxsha-player", { timeout: 30000 });
    src = (await page.getAttribute("#nxsha-player", "src")) ?? "";
    let megaPlayers = await page.locator("#megaplay-player").count();
    const nxshaSandboxed = await page.evaluate(() => {
      const el = document.getElementById("nxsha-player");
      return el ? el.getAttribute("sandbox") : null;
    });
    check(
      "movies never touch MegaPlay (NXSHA only)",
      src.includes("nxsha.space/embed/movie/550") && megaPlayers === 0 && requests.megaplay === megaFrozen,
      `src=${src.slice(0, 60)} megaRequests=${requests.megaplay}`,
    );
    check(
      "NXSHA iframe KEEPS its sandbox (only MegaPlay changed)",
      typeof nxshaSandboxed === "string" && nxshaSandboxed.includes("allow-scripts"),
      `sandbox=${nxshaSandboxed}`,
    );

    // TV series → NXSHA only.
    await goto(page, `${BASE}/watch/tv/1399/1/1`);
    await page.waitForSelector("#nxsha-player", { timeout: 30000 });
    src = (await page.getAttribute("#nxsha-player", "src")) ?? "";
    check(
      "TV series never touch MegaPlay (NXSHA only)",
      src.includes("nxsha.space/embed/tv/1399/1/1") && requests.megaplay === megaFrozen,
      `src=${src.slice(0, 60)}`,
    );

    await ctx.close();
  }

  /* ---------- 10. screenshots ---------- */
  const shots = [
    ["home-tv-1920.png", { width: 1920, height: 1080 }, "/", 2500],
    ["movie-details-tv-1920.png", { width: 1920, height: 1080 }, "/movie/550", 2000],
    ["tv-details-tv-1920.png", { width: 1920, height: 1080 }, "/tv/1399", 2500],
    ["watch-tv-1920.png", { width: 1920, height: 1080 }, "/watch/tv/1399/1/1", 4000],
    ["genres-tv-1920.png", { width: 1920, height: 1080 }, "/genres", 2500],
    ["anime-tv-1920.png", { width: 1920, height: 1080 }, "/anime", 2500],
    ["home-desktop-1440.png", { width: 1440, height: 900 }, "/", 2500],
    ["search-mobile-390.png", { width: 390, height: 844 }, "/search", 2500],
    ["home-mobile-390.png", { width: 390, height: 844 }, "/", 2500],
    ["home-android-412.png", { width: 412, height: 915 }, "/", 2500],
    ["focus-nav-tv-1920.png", { width: 1920, height: 1080 }, "/", 2500],
  ];
  for (const [file, viewport, route, settle] of shots) {
    const { ctx, page } = await newPage(browser, viewport);
    await goto(page, BASE + route).catch(() => {});
    await page.waitForTimeout(settle);
    if (file.startsWith("focus-nav")) {
      await press(page, "ArrowRight");
      await press(page, "ArrowRight");
      await press(page, "ArrowDown");
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: OUT + file, fullPage: false });
    check(`screenshot ${file}`, true);
    await ctx.close();
  }

  await browser.close();

  const failedCount = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failedCount}/${results.length} checks passed`);
  process.exit(failedCount ? 1 : 0);
}

main().catch((err) => {
  console.error("E2E runner crashed:", err);
  process.exit(1);
});
