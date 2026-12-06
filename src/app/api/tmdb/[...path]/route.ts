/**
 * CINEMA+ — server-side TMDb proxy for client components.
 *
 * Strict allowlist of paths and query parameters so the TMDb key stays
 * server-side and the endpoint can't be used as an open proxy.
 */

import { NextRequest, NextResponse } from "next/server";
import { tmdbFetch, TmdbError } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

/** Exact 2-segment lists. */
const ALLOWED_SIMPLE = new Set([
  "trending/movie/day",
  "trending/movie/week",
  "trending/tv/day",
  "trending/tv/week",
  "trending/all/day",
  "trending/all/week",
  "movie/popular",
  "movie/top_rated",
  "movie/now_playing",
  "movie/upcoming",
  "tv/popular",
  "tv/top_rated",
  "tv/on_the_air",
  "tv/airing_today",
  "search/multi",
  "search/movie",
  "search/tv",
  "discover/movie",
  "discover/tv",
  "genre/movie/list",
  "genre/tv/list",
]);

const ALLOWED_PARAMS = new Set([
  "page",
  "query",
  "with_genres",
  "without_genres",
  "primary_release_year",
  "first_air_date_year",
  "sort_by",
  "vote_average.gte",
  "vote_count.gte",
  "include_adult",
  "language",
  "region",
  "with_original_language",
  "air_date.gte",
  "air_date.lte",
]);

const RESERVED_SECOND_SEGMENTS = new Set([
  "popular",
  "top_rated",
  "now_playing",
  "upcoming",
  "on_the_air",
  "airing_today",
]);

function allowedPath(segments: string[]): boolean {
  if (segments.length === 2) {
    if (ALLOWED_SIMPLE.has(segments.join("/"))) return true;
    // movie/{id} or tv/{id} detail lookups
    if (segments[0] === "movie" || segments[0] === "tv") {
      return (
        !RESERVED_SECOND_SEGMENTS.has(segments[1]) &&
        /^[\w-]{1,64}$/.test(segments[1])
      );
    }
    return false;
  }
  // trending/{movie|tv|all}/{day|week}
  if (segments.length === 3 && segments[0] === "trending") {
    return ["movie", "tv", "all"].includes(segments[1]) && ["day", "week"].includes(segments[2]);
  }
  // movie/{id}, movie/{id}/credits|similar|recommendations
  if (segments.length === 3 && segments[0] === "movie") {
    return /^[\w-]{1,64}$/.test(segments[1]) && ["credits", "similar", "recommendations", "external_ids"].includes(segments[2]);
  }
  // tv/{id}, tv/{id}/credits|similar|recommendations|external_ids
  if (segments.length === 3 && segments[0] === "tv") {
    return /^[\w-]{1,64}$/.test(segments[1]) && ["credits", "similar", "recommendations", "external_ids"].includes(segments[2]);
  }
  // tv/{id}/season/{n}
  if (segments.length === 4 && segments[0] === "tv" && segments[2] === "season") {
    return /^[\w-]{1,64}$/.test(segments[1]) && /^\d{1,4}$/.test(segments[3]);
  }
  return false;
}

/** Tiny in-memory cache to soften bursts (per server instance). */
const cache = new Map<string, { expires: number; body: string; status: number }>();
const MAX_CACHE = 200;
function cacheGet(key: string) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit;
  if (hit) cache.delete(key);
  return null;
}
function cacheSet(key: string, body: string, status: number) {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expires: Date.now() + 60_000, body, status });
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  const segments = (path ?? []).map((s) => decodeURIComponent(s));

  if (segments.length === 0 || !allowedPath(segments)) {
    return NextResponse.json({ error: "unsupported_tmdb_path" }, { status: 404 });
  }

  const url = new URL(req.url);
  const params: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    if (ALLOWED_PARAMS.has(key)) params[key] = value;
  }

  const cacheKey = `${segments.join("/")}?${JSON.stringify(params)}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return new NextResponse(cached.body, {
      status: cached.status,
      headers: { "Content-Type": "application/json", "X-Cinema-Cache": "hit" },
    });
  }

  try {
    const data = await tmdbFetch(`/${segments.join("/")}`, params, 600);
    const body = JSON.stringify(data);
    cacheSet(cacheKey, body, 200);
    return new NextResponse(body, {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
    });
  } catch (err) {
    if (err instanceof TmdbError) {
      const status = err.status === 429 ? 503 : err.status;
      return NextResponse.json(
        { error: err.status === 429 ? "rate_limited" : "tmdb_error", message: err.message },
        { status, headers: err.status === 429 ? { "Retry-After": "5" } : undefined },
      );
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
