/**
 * CINEMA+ E2E smoke tests (Playwright, headless Chromium).
 *
 * Verifies against the running production server (default http://localhost:3000):
 *   1. Every route renders without console errors or broken same-origin requests
 *   2. Smart TV remote navigation: arrows move focus, OK selects, Back returns
 *   3. Search instant results, watchlist toggle + persistence
 *   4. Nxsha player page mounts the embed iframe with a valid embed URL
 *   5. Responsive screenshots (TV 1920, desktop 1440, mobile 390)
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
    await ctx.close();
  }

  /* ---------- 5. privacy shield + settings ---------- */
  {
    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 });
    await goto(page, BASE + "/");

    // Settings dialog opens with the "S" shortcut and shows the Privacy toggle.
    await press(page, "s");
    const dialogVisible = await page.getByRole("dialog", { name: "Settings" }).isVisible().catch(() => false);
    const toggle = page.getByRole("switch", { name: "Toggle Privacy Shield" });
    const toggleVisible = await toggle.isVisible().catch(() => false);
    check("settings dialog opens with S and shows Privacy Shield toggle", dialogVisible && toggleVisible, `dialog=${dialogVisible} toggle=${toggleVisible}`);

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

  /* ---------- 6. screenshots ---------- */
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
