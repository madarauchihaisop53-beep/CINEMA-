# CINEMA+ — Your personal cinema. Every screen.

A premium, Netflix-inspired **personal streaming website** optimized for **Smart TVs** (remote-control
navigation) and fully responsive on Android phones, tablets, laptops and desktops.

- **Metadata:** [TMDb API](https://www.themoviedb.org/) (movies, TV, search, genres, cast, seasons, episodes)
- **Playback:** [Nxsha.space Embed API](https://nxsha.space/embed) — the single, central player for every
  movie and TV episode (no other video provider is used anywhere)
- **No accounts:** no registration, login, passwords or subscriptions — the watchlist, continue-watching
  and resume data live in the device's `localStorage`
- **No video files** are downloaded, stored or rehosted by this app

---

## Preview

| Home (Smart TV 1920×1080) | Watch page |
| --- | --- |
| ![Home on a 1920×1080 TV](docs/preview/home-tv-1920.png) | ![Watch page](docs/preview/watch-tv-1920.png) |

More screenshots in [`docs/preview/`](docs/preview): movie & TV details, genre browsing, TV focus
navigation, and responsive desktop (1440) / mobile (390) renders.

## Feature list

| # | Requirement | Where |
| --- | --- | --- |
| 1 | Home page with hero banner + featured content | `/` (hero + 10 curated rows + genre chips + library rows) |
| 2 | Trending movies | `/movies/trending` |
| 3 | Popular movies | `/movies/popular` |
| 4 | Top-rated movies | `/movies/top-rated` |
| 5 | Recently released movies | `/movies/latest` |
| 6 | TV shows hub | `/tv` |
| 7 | Popular TV shows | `/tv/popular` (+ `/tv/top-rated`) |
| 8 | Genre browsing | `/genres` (Movies/TV tabs + genre chips + discover grid) |
| 9 | Search with instant search + filters | `/search` (debounced instant search, type/genre/year/sort filters) |
| 10 | Movie details page | `/movie/[id]` (meta, cast, crew, similar, resume-aware Play) |
| 11 | TV show details page | `/tv/[id]` (seasons & episode browser, cast, similar) |
| 12 | Dedicated watch/player page | `/watch/movie/[id]`, `/watch/tv/[id]/[season]/[episode]` |
| 13 | Personal watchlist | `/watchlist` (add/remove, clear) |
| 14 | Continue watching | `/continue-watching` |
| 15 | Recently watched | `/recently-watched` |
| 16 | Anime hub (series + films) | `/anime`, `/anime/tv`, `/anime/movies` (TMDb discover: Animation + Japanese original language) |
| 17 | Privacy Shield (ON by default) | Player settings toggle; persisted in `cinema-plus:privacy-shield` |

Plus: `/movies` collection hub, loading/error/404 states, footer with TMDb/Nxsha attribution.

## Privacy Shield

A default-on, per-visitor privacy layer (toggle in the **player settings** panel on the watch page;
preference stored in `localStorage`):

- **Tracker blocking** — `fetch`/`XMLHttpRequest`/`sendBeacon`/`EventSource` requests from our own
  document to a curated snapshot of EasyPrivacy + DuckDuckGo Tracker Radar tracking domains are
  dropped. First-party, TMDb and Nxsha hosts are always allowed.
- **Pop-up shield** — `window.open` without a real user gesture (or pointing at a suspicious
  destination) is blocked with a toast.
- **External navigation guard** — suspicious destinations (non-https, IP hosts, `user@host` tricks,
  punycode/homograph bait, phishing keyword patterns) require explicit confirmation before leaving;
  every new-tab link is forced to `rel="noopener noreferrer"`.

**Pop-up-free playback (Brave-style):** the Nxsha player iframe is rendered with a browser-level
sandbox (`allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads`) that
deliberately does **not** grant `allow-popups` or `allow-top-navigation` — every pop-up/tab the
player attempts is silently blocked by the browser while playback continues unaffected. This is the
same embed-sandbox mechanism Brave uses; the iframe's own document is never modified or injected
into. Ad-free playback is further aided by the documented Nxsha params `disable_app_ad=true` and
`disable_dl_button=true`, which are now **on by default** (reversible in player settings).

## Nxsha integration (the central playback service)

All playback URLs are generated in **one reusable service**: `src/lib/nxsha.ts`. Only endpoints and
parameters documented at <https://nxsha.space/embed> are used — nothing invented.

- **Movies:** `https://nxsha.space/embed/movie/{tmdb_or_imdb_id}`
- **TV shows:** `https://nxsha.space/embed/tv/{tmdb_or_imdb_id}/{season}/{episode}` (season 0 = specials supported)
- **Download page links** (Nxsha-hosted, we never rehost): `/dl/movie/{id}`, `/dl/tv/{id}/{season}/{episode}`

**ID compatibility (verified):** the Nxsha documentation's own examples use TMDb IDs
(`/embed/movie/550` = Fight Club, `/embed/tv/1399/1/1` = Game of Thrones) and the history payload
reports `media.id` as the resolved TMDB ID. CINEMA+ therefore passes **TMDb IDs** directly — no risky
TMDb↔IMDb conversion. IMDb IDs (`tt…`) also pass through when available. A title is **never** shown as
playable without a valid playback identifier (`isPlayable()` gates the UI).

**Documented query parameters supported in Player Settings** (`src/components/player/PlayerSettings.tsx`):

| Option | Parameter |
| --- | --- |
| Autoplay | `?autoplay=true` |
| Start muted | `?muted=true` |
| Fullscreen on first click | `?fullscreen=true` |
| Autoplay next episode | `?autoplayNext=true` |
| Force subtitle track (ISO 639-1) | `?sub=hi` |
| Audio language (ISO 639-1) | `?lang=en` |
| Player accent color | `?color=yellow\|netflix\|red\|blue\|purple\|green\|pink\|orange` |
| Server priority + single-server lock | `?server=…&one_server=true` (names from the documented Servers list) |
| Hide download button | `?disable_dl_button=true` |
| Hide app branding | `?disable_app_ad=true` |

**Watch history & resume (real data only):** the player attaches the official
[`NxshaHistory` SDK](https://nxsha.space/embed-history.js) (`src/lib/history-sdk.ts`,
`src/components/player/NxshaPlayer.tsx`). Progress is stored **only** from real `onProgress` callbacks
(clamped 0–100, keyed by media identity `movie:550` / `tv:1399:1:2`), and resume uses
`history.seek()` when saved progress exists (>15 s left, not ended). If a nested third-party provider
can't report progress (`onUnsupported`) or the SDK is unreachable, the UI **says so explicitly** and
nothing is recorded — CINEMA+ never pretends progress is saved. If the embed switches episodes
internally, the app follows via `event.media` and never stores the new episode under an old key.

**Error handling:** loading overlay, 30 s watchdog, retry button, "open player in new tab" fallback,
and an honest "not playable" state when identifiers are missing.

## Smart TV priority

- **Spatial arrow-key navigation** (`src/lib/spatial.ts` + `src/hooks/useRemoteNav.ts`): ← ↑ → ↓ move
  focus to the geometrically nearest focusable element; every interactive element carries
  `data-tv-focus` with a large white/gold focus ring and scale-up.
- **OK/Enter/Space** selects (native buttons/links + custom elements).
- **Back/Escape** returns (Android TV `Escape`, `BrowserBack`, Samsung/Tizen keycode 10009, LG 461,
  Backspace). Overlay drawers close first via a back-handler registry (`src/lib/back.ts`), then history.
- Large poster cards, big tap targets (≥44 px), simple top navigation, no hover-only actions,
  no tiny controls, no keyboard required for ordinary use.
- Focused elements scroll into view (`scrollIntoView({block:'nearest'})`), rows have remote-friendly
  chevron buttons, drawers are full-height with big Close buttons.
- Lightweight CSS-only animations (no animation libraries), lazy-loaded images, optimized TMDb image
  sizes, cached metadata — designed for low-powered TV browsers.

## Architecture

```
cinema-plus/
├── src/app/                      # Next.js 16 App Router pages (server components by default)
│   ├── page.tsx                  # Home (hero + rows)
│   ├── movies/…  tv/…            # Hubs + trending/popular/top-rated/latest grids
│   ├── genres/  search/          # Genre browser, instant search + filters
│   ├── movie/[id]  tv/[id]       # Details (cast, seasons/episodes, similar)
│   ├── watch/movie/[id]          # Player page (movies)
│   ├── watch/tv/[id]/[s]/[e]/    # Player page (TV, season/episode)
│   ├── watchlist/ continue-watching/ recently-watched/
│   └── api/tmdb/[...path]/       # Strict allowlisted TMDb proxy for client widgets
├── src/lib/
│   ├── nxsha.ts                  # ★ Central Nxsha playback service (URL builders, validation)
│   ├── history-sdk.ts            # NxshaHistory SDK loader + typings
│   ├── tmdb.ts                   # Server-only TMDb client (key stays server-side)
│   ├── storage.ts                # localStorage library (watchlist/progress/settings)
│   ├── spatial.ts                # TV remote spatial-navigation geometry (unit-tested)
│   └── genres.ts  map.ts  format.ts  constants.ts  back.ts  client-api.ts
├── src/hooks/                    # useRemoteNav, useLibrary (useSyncExternalStore), useDebounced
├── src/components/               # layout/ ui/ content/ player/
└── src/lib/*.test.ts             # Vitest unit tests (39)
```

**Stack:** Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind CSS v4 · React 19 · Vitest.
**Security:** TMDb key is server-only (`server-only` package + no `NEXT_PUBLIC_` prefix); client
components reach TMDb only through the allowlisted `/api/tmdb/*` proxy (path + query allowlist,
in-memory cache, 429 handling). Verified: no key bytes appear in any client bundle.
**Caching:** server fetches revalidate hourly (details/rows), 5–10 min for search/discover; images via
`next/image` with TV-sane `deviceSizes`.

## Testing performed

- `npm test` — **94/94 unit tests pass**: Privacy Shield URL/tracker rules, Nxsha URL generation (all documented params, ISO 639-1
  validation, history IDs, unplayable IDs), storage (progress/continue/recent/watchlist/settings),
  the episode-state model (progress isolation between episodes, one active Continue Watching entry
  per series with safe legacy migration, movie independence), auto-next session stamps (stale and
  duplicate events), the resume-seek gate (never into an episode's final moments) and the stale-write
  guard (a buffered flush can't pollute a fresh episode), the fullscreen orientation manager
  (lock-once, unlock, desktop/TV untouched, unsupported devices), spatial navigation geometry,
  TMDb→card mapping, formatters.
- `npm run build` — production build passes (17 routes) with TypeScript checks.
- `npm run lint` — 0 errors, 0 warnings.
- `node scripts/e2e-smoke.mjs` — **53/53 Playwright E2E checks pass** against the production server:
  all 18 routes render with zero console errors or failed requests; TV remote flow (arrow focus
  movement, OK opens titles, Back returns — including deep links staying inside the app and drawers
  consuming Back first); instant search; watchlist persistence; the Nxsha iframe loading a real
  embed URL with history callbacks enabled; the Pop-up Shield (sandboxed iframe without
  `allow-popups`, ad-free embed defaults); Privacy Shield (default-on toggle, pop-up blocking,
  suspicious-link confirmation, localStorage persistence); **auto-next episode sync** (documented
  Nxsha history message → URL/state sync, live player session kept with ZERO embed reloads —
  counted at the network level — so playback and audio continue, per-episode progress isolation,
  duplicate/stale event discard, one Continue Watching entry per series, and a manual episode
  switch producing exactly one clean re-attach to the chosen episode);
  **strict provider separation** (anime episodes and anime movies stream through MegaPlay
  with zero NXSHA requests, movies and TV series stream through NXSHA with zero MegaPlay
  requests, the documented sub|dub switch reloads the embed, MegaPlay's iframe carries no
  sandbox (its documented requirement) while NXSHA's keeps its sandbox, documented MegaPlay events
  sync progress and trigger auto-next on `complete`, foreign-origin events are rejected);
  **fullscreen orientation** (mobile locks landscape once, desktop untouched, unlock on exit);
  the mobile pill-shaped glass bottom tab bar (5 destinations, active state, navigation) and the
  logo-adjacent Search pill. Generates the responsive screenshots in `docs/preview/`
  (TV 1920, desktop 1440, Android 412, mobile 390).
- Live integration: every page route returns 200 (404 page works), `/api/tmdb/*` returns real data
  (trending, search, discover, details, seasons) and rejects blocked paths/IDs, Nxsha embed URLs for
  movie/TV/IMDb IDs and the history SDK all respond 200, cast/episode data renders on details pages.

## Episode state & player resilience (bug fixes)

Three defects in the first release were root-caused and fixed against the official
[Nxsha history guide](https://nxsha.space/embed-history-guide.md):

1. **Auto-next lag & wrong resume point.** The app only noticed provider-side episode changes on
   the throttled (≤1/5s) `onProgress` callback — hence the 6–7s UI lag — and `onReady` seeked with
   the *previous* episode's saved position (watching episode 2 restarted near episode 1's ending).
   Now the documented raw `postMessage` channel detects switches immediately, the URL/episode state
   update instantly (via `router.replace`, deduplicated), every event is stored under **its own**
   episode key ("do not store a new episode under an old content key"), and resume-seek applies
   only to the episode the user intentionally opened, and never into an episode's final moments
   (a 95%-of-duration / 30-second floor on top of the documented 15-second rule — stopping "at the
   very ending" now restarts at 00:00 instead of loading the ending). Every timeline-bearing event
   (progress/play/pause/seeked/**ended**) is stored under **its own** episode key, and a stale-write
   guard holds the first suspicious write of an unwatched episode until playback confirms it.
   Wire-level `sessionId`/`sequence` stamps and event-timestamp monotonicity discard stale/duplicate
   events; the raw `postMessage` channel is the authoritative save path because the SDK drops
   messages whose `historyId` rotates after an internal navigation. The whole watch UI is hosted by
   the parameter-less `/watch` layout (`WatchSurface`), so navigating between episodes re-renders
   the same player instance: the Nxsha iframe — and its sound — survive the page swap with zero
   reloads (moving an iframe in the DOM reloads it, which silently restarted playback at stale
   positions and muted audio; the earlier portal approach did exactly that).
2. **Duplicate Continue Watching entries.** Each episode left its own card. Now a per-series active
   pointer (`cinema-plus:active`) keeps exactly one Continue Watching entry per series/movie —
   replaced whenever another episode starts (manual, skipping, or auto-next) — while every episode
   keeps its own resume point. Existing duplicate data is migrated lazily and safely (never-played
   noise is dropped; watched history is never deleted). Movies are independent of series.
3. **No screen orientation handling.** Entering fullscreen on mobile now requests landscape
   (Screen Orientation API, once per fullscreen — no duplicate requests) and leaving it — via
   player controls, browser controls, Back, or navigating away — restores the previous orientation.
   Locking is limited to touch-first devices: desktop and Smart TV fullscreen behaviour is
   untouched, and unsupported devices (e.g. iOS Safari, which has no `orientation.lock`) degrade
   gracefully with no errors.

## Strict content provider separation

CINEMA+ uses exactly two playback/content providers, with a hard boundary between them
(enforced in `src/lib/providers/` and covered by unit + E2E tests):

| Category | Provider | API (all documented, nothing invented) |
|---|---|---|
| Movies, TV series + episodes | **NXSHA** (`nxsha.space`) | embed URLs + history SDK/`nxsha:history` channel (per the Nxsha history guide) |
| Anime (movies, series, episodes) | **MegaPlay** (`megaplay.buzz`) | `/stream/ani/{anilistId}/{ep}/{sub\|dub}`, `/stream/mal/{malId}/{ep}/{sub\|dub}`, `/stream/s-2/{episode_embed_id}/{sub\|dub}` + documented `postMessage` events (`time`/`complete`/`error`/`watching-log`) |

- **Anime** follows the existing Anime category definition (TMDb Animation genre 16 +
  Japanese original language), so anime movies are anime too; Western animation stays TV/movie → NXSHA.
- **Routing** (`src/lib/providers/router.ts`) selects the provider from the category and
  nothing else. There is **no cross-provider fallback anywhere**: a failed anime stream shows
  an honest error state (MegaPlay's docs state some titles are not yet mapped to MAL/AniList
  IDs) and never retries NXSHA; NXSHA failures never touch MegaPlay. `ProviderIsolationError`
  makes cross-category use a hard error.
- **Episode resolution** (server-side, `src/lib/anilist.ts`): TMDb titles are resolved to the
  AniList franchise chain (AniList GraphQL — the documented ID source for MegaPlay's
  MAL/AniList endpoints), then TMDb seasons map onto sequel entries (handling split-cour
  seasons) to produce the exact MegaPlay episode number. Resolution runs on the server; the
  Anikoto companion API is called server-side only (per its documented rate limits).
- **Iframe policy**: the MegaPlay embed carries **no sandbox attribute** — the provider's
  player detects any sandbox and refuses to run ("Remove sandbox to use it"; their documented
  embed example is a bare `<iframe … allowfullscreen>`). Fullscreen/autoplay/picture-in-picture
  are granted through the `allow` Permissions-Policy attribute instead, and the integration stays
  pinned to the trusted `https://megaplay.buzz` origin (fixed URL builders + origin-checked
  messages). NXSHA's iframe keeps its own sandbox unchanged (verified in E2E both ways).
- **Playback features**: audio-language **sub|dub** selector (documented parameter), progress
  tracking + Continue Watching sync via the documented events (`time`/`watching-log`), episode
  completion via `complete` (marks finished + hides the Continue Watching card), and app-side
  **auto-next** on `complete`. Same-origin policy: only `https://megaplay.buzz` messages count.

Known limitations (documented provider behavior, not bugs):

- **Anime cannot be resumed at a saved timestamp** — MegaPlay's documented API exposes no
  seek/start-at parameter, so reopening an anime episode starts at 00:00 (progress tracking,
  Continue Watching and completion still work fully). NXSHA titles resume exactly as before.
- **MegaPlay coverage gap** — per MegaPlay's docs, "not every show is synced or mapped to MAL
  and AniList IDs yet"; unmapped titles show an error state with a retry (which tries the other
  documented MegaPlay ID mapping — MAL vs AniList — before failing).
- **Season/episode mapping is best-effort** for irregular franchise layouts (mixed
  specials/OVA seasons, TMDb seasons that don't align with AniList entries); specials
  (season 0) are never mapped. The resolved AniList entry's title is shown in the player
  ("via …") so a mapping is always visible.
- **Anime auto-next loads the next episode fresh** (MegaPlay has no session-keeping protocol,
  unlike NXSHA's kept live session).

## Environment variables

See `.env.example`. Copy to `.env.local` for development:

| Variable | Required | Notes |
| --- | --- | --- |
| `TMDB_API_KEY` | ✅ | TMDb v3 API key ([get one free](https://www.themoviedb.org/settings/api)). **Server-side only** — never `NEXT_PUBLIC_`. |
| `TMDB_READ_ACCESS_TOKEN` | optional | TMDb v4 read token; used as Bearer auth if set. |
| `NEXT_PUBLIC_SITE_URL` | optional | Canonical public URL for metadata. |

## Deployment

### Local

```bash
cd cinema-plus
cp .env.example .env.local   # then paste your TMDb key
npm install
npm run dev                  # http://localhost:3000
# production:
npm run build && npm start
```

### Vercel (free hobby tier works)

1. Push this folder to a Git provider (or `npx vercel` from the folder).
2. Import the project in Vercel → **Framework preset: Next.js** (build `next build`, no special config).
3. Add environment variables (Project → Settings → Environment Variables):
   `TMDB_API_KEY` (required), optionally `TMDB_READ_ACCESS_TOKEN`, `NEXT_PUBLIC_SITE_URL`.
4. Deploy. Any free static host with Next.js support works the same way.

For Smart TVs, open the deployed URL in the TV browser and add it to the home screen / favorites.
Remote keys: arrows = move, OK = select, Back = return.

## Limitations (honest notes)

- **Playback progress** can only be recorded when the active Nxsha source reports a real timeline.
  Some multi-server sources play inside nested third-party iframes; for those the app shows a notice
  and simply doesn't record progress (per the Nxsha docs, no reliable timeline exists cross-origin).
- **Resume** depends on the same signals; the player seeks on `onReady` when trustworthy data exists.
- The NxshaHistory SDK drops messages whose `historyId` no longer matches the attach request
  (it rotates on internal navigation) and ignores sessions that did not start with `ready`, so
  progress saving and episode-switch detection run on the documented raw `postMessage` channel,
  which keeps the wire's `sessionId`/`sequence`/`timestamp` intact. SDK callbacks are still used
  for attach, resume-seek (`onReady`) and the unsupported-source notice.
- **Screen orientation lock** is not available everywhere: iOS Safari does not expose
  `orientation.lock`, and some browsers reject it without a permission — both are handled silently;
  those devices simply keep their current orientation in fullscreen.
- If the provider plays an episode the app has already navigated away from (e.g. the user presses
  "previous" inside the embed), the app follows the provider and navigates back — by design, the UI
  always tracks what the embed is actually playing.
- Progress that stops within the last 5% of an episode (or under 30 seconds from the end) is not
  resumed — that episode restarts at 00:00 on purpose ("stopped at the very ending" should never
  load the ending). The position is still kept in storage and its Continue Watching card is
  hidden, matching finished behaviour.
- The Nxsha player runs inside a cross-origin iframe: its internal keys (play/pause while inside the
  player) belong to the iframe; the app's remote layer covers app navigation and player-page controls.
- TMDb free-tier rate limits (~40 req/s shared) apply; the app caches aggressively and surfaces a
  friendly message on 429. Metadata is provided by TMDb — this product uses the TMDb API but is not
  endorsed or certified by TMDb.
- Watchlist/history are per-device (localStorage) by design — there is no account system.
- Some titles on TMDb may lack anything playable on Nxsha; the player shows an explicit
  "not playable / failed to load" state rather than faking playback.
