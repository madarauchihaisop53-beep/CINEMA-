/**
 * Real MegaPlay playback probe — unlike scripts/e2e-smoke.mjs this does NOT
 * block provider documents: the real megaplay.buzz player loads and reports
 * through its documented postMessage channel. Used to verify the sandbox fix
 * end-to-end (player initializes, SUB/DUB switch, episode switching, fullscreen,
 * progress storage, prev/next, Android emulation).
 *
 *   node scripts/probe-megaplay-playback.mjs [baseUrl]
 *
 * Screenshots land in docs/preview/ (megaplay-sub.png, megaplay-dub.png,
 * megaplay-android.png) for visual verification of the player UI.
 */

import { chromium, devices } from "playwright";
import { mkdir } from "node:fs/promises";

const BASE = process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("../docs/preview/", import.meta.url).pathname;

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

/** Install a raw capture of every message the MegaPlay embed sends us. */
async function instrument(page) {
  await page.addInitScript(() => {
    window.__mega = [];
    window.addEventListener("message", (e) => {
      if (e.origin !== "https://megaplay.buzz") return;
      let data = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          /* keep raw string */
        }
      }
      window.__mega.push({ at: Date.now(), data });
    });
  });
}

function summarize(events) {
  const kinds = {};
  const times = [];
  for (const e of events) {
    const d = e.data;
    const kind =
      (d && typeof d === "object" && (d.event || d.type || d.channel || "unknown")) || "raw";
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    if (d && typeof d === "object") {
      if (typeof d.time === "number") times.push(d.time);
      if (typeof d.currentTime === "number") times.push(d.currentTime);
    }
  }
  return { count: events.length, kinds, firstTime: times[0] ?? null, lastTime: times[times.length - 1] ?? null };
}

async function waitForFrame(page, timeout = 30000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const frame = page.frames().find((f) => /megaplay\.buzz\/stream\//.test(f.url()));
    if (frame) return frame;
    await page.waitForTimeout(300);
  }
  return null;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({
    args: ["--autoplay-policy=no-user-gesture-required"],
  });

  /* ---------- 1. desktop: SUB playback + symptom capture ---------- */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await instrument(page);

  await page.goto(`${BASE}/watch/tv/1429/1/1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#megaplay-player", { timeout: 30000 });

  const src = (await page.getAttribute("#megaplay-player", "src")) ?? "";
  check("embed URL is the documented MegaPlay form", /^https:\/\/megaplay\.buzz\/stream\/ani\/\d+\/\d+\/sub$/.test(src), src);

  const hasSandbox = await page.evaluate(() => {
    const el = document.getElementById("megaplay-player");
    return el ? el.hasAttribute("sandbox") : null;
  });
  check("MegaPlay iframe has NO sandbox attribute (documented requirement)", hasSandbox === false, `hasSandbox=${hasSandbox}`);

  const frame = await waitForFrame(page);
  check("real megaplay.buzz frame attached", !!frame, frame ? frame.url() : "none");

  // Give the real player time to initialize and start playing.
  await page.waitForTimeout(15000);
  try {
    await page.locator("#megaplay-player").screenshot({ path: OUT + "megaplay-sub.png", timeout: 10000 });
    await page.screenshot({ path: OUT + "megaplay-sub-full.png" });
  } catch (err) {
    console.log("   screenshot warning:", String(err).split("\n")[0]);
    await page.screenshot({ path: OUT + "megaplay-sub-full.png" }).catch(() => {});
  }

  const subEvents = await page.evaluate(() => window.__mega ?? []);
  const sub = summarize(subEvents);
  console.log("   SUB events:", JSON.stringify(sub));
  check("player emitted messages on the documented channel", sub.count > 0, `count=${sub.count} kinds=${JSON.stringify(sub.kinds)}`);
  check(
    "playback time advanced (real playback)",
    sub.lastTime !== null && sub.firstTime !== null && sub.lastTime > sub.firstTime,
    `first=${sub.firstTime} last=${sub.lastTime}`,
  );

  const progress = await page.evaluate(() => localStorage.getItem("cinema-plus:progress") || "");
  check("progress saved to Continue Watching storage", progress.includes('"tv:1429:1:1"'), progress.slice(0, 80));

  /* ---------- 2. DUB switch ---------- */
  await page.getByRole("button", { name: "dub", exact: true }).click();
  await page.waitForTimeout(3000);
  const dubSrc = (await page.getAttribute("#megaplay-player", "src")) ?? "";
  check("DUB switch rebuilds the documented /dub URL", /\/dub$/.test(dubSrc), dubSrc);
  await instrument(page); // no-op safe
  await page.waitForTimeout(12000);
  try {
    await page.locator("#megaplay-player").screenshot({ path: OUT + "megaplay-dub.png", timeout: 10000 });
  } catch (err) {
    console.log("   screenshot warning:", String(err).split("\n")[0]);
    await page.screenshot({ path: OUT + "megaplay-dub-full.png" }).catch(() => {});
  }
  const dubEvents = await page.evaluate(() => window.__mega ?? []);
  const dub = summarize(dubEvents);
  console.log("   DUB events:", JSON.stringify(dub));

  /* ---------- 3. episode switching via Next/Previous ---------- */
  await page.getByRole("button", { name: /Next episode/ }).click();
  await page.waitForTimeout(4000);
  check("Next episode navigates to S1E2", page.url().includes("/watch/tv/1429/1/2"), page.url());
  const frame2 = await waitForFrame(page);
  check("new MegaPlay frame loads for the next episode", !!frame2, frame2 ? frame2.url() : "none");
  await page.getByRole("button", { name: /Previous episode/ }).click();
  await page.waitForTimeout(3000);
  check("Previous episode navigates back to S1E1", page.url().includes("/watch/tv/1429/1/1"), page.url());

  /* ---------- 4. fullscreen ---------- */
  const fsOk = await page.evaluate(async () => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Fullscreen"));
    if (!btn) return "no-button";
    btn.click();
    await new Promise((r) => setTimeout(r, 800));
    const entered = !!document.fullscreenElement;
    if (entered) document.exitFullscreen?.();
    await new Promise((r) => setTimeout(r, 400));
    return entered ? "entered" : "denied";
  });
  check("fullscreen enters (allow attribute + allowFullScreen kept)", fsOk === "entered", fsOk);

  await ctx.close();

  /* ---------- 5. Android emulation ---------- */
  const android = await browser.newContext({ ...devices["Pixel 7"] });
  const apage = await android.newPage();
  await instrument(apage);
  await apage.goto(`${BASE}/watch/tv/1429/1/1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await apage.waitForSelector("#megaplay-player", { timeout: 30000 });
  const aFrame = await waitForFrame(apage);
  check("Android (Pixel 7 emulation): real MegaPlay frame attached", !!aFrame, aFrame ? aFrame.url() : "none");
  await apage.waitForTimeout(12000);
  try {
    await apage.locator("#megaplay-player").screenshot({ path: OUT + "megaplay-android.png", timeout: 10000 });
    await apage.screenshot({ path: OUT + "megaplay-android-full.png" });
  } catch (err) {
    console.log("   screenshot warning:", String(err).split("\n")[0]);
    await apage.screenshot({ path: OUT + "megaplay-android-full.png" }).catch(() => {});
  }
  const aEvents = await apage.evaluate(() => window.__mega ?? []);
  const aSum = summarize(aEvents);
  console.log("   ANDROID events:", JSON.stringify(aSum));
  check("Android: player emitted documented messages", aSum.count > 0, `count=${aSum.count}`);
  await android.close();

  await browser.close();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} probe checks passed`);
  if (passed !== results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Probe crashed:", err);
  process.exitCode = 1;
});
