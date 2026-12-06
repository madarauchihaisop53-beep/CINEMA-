"use client";

/**
 * Search page: instant (debounced) TMDb search + filters.
 * With no query, it browses Discover with the active filters instead.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { apiGet } from "@/lib/client-api";
import type { TmdbPaged, TmdbListResult } from "@/lib/tmdb";
import { toCardItems, CardItem } from "@/lib/map";
import { MOVIE_GENRES, TV_GENRES, SORT_OPTIONS, genreNames } from "@/lib/genres";
import { useDebouncedValue } from "@/hooks/useDebounced";
import { MediaGrid } from "@/components/content/MediaGrid";
import { Button } from "@/components/ui/Button";
import { Spinner, CardSkeleton } from "@/components/ui/Spinner";
import { Select } from "@/components/ui/Select";

type TypeFilter = "all" | "movie" | "tv";

function useFilters() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [genre, setGenre] = useState("");
  const [year, setYear] = useState("");
  const [sort, setSort] = useState("popularity.desc");
  return { query, setQuery, type, setType, genre, setGenre, year, setYear, sort, setSort };
}

const YEARS = Array.from({ length: 45 }, (_, i) => String(new Date().getFullYear() - i));

function applyFilters(
  items: TmdbListResult[],
  type: TypeFilter,
  genre: string,
  year: string,
): TmdbListResult[] {
  return items.filter((item) => {
    const isMovie = !!(item.title || item.release_date);
    const isTv = !!(item.name || item.first_air_date);
    if (type === "movie" && !isMovie) return false;
    if (type === "tv" && !isTv) return false;
    if (genre) {
      const gid = Number(genre);
      if (!(item.genre_ids ?? []).includes(gid)) return false;
    }
    if (year) {
      const d = item.release_date ?? item.first_air_date ?? "";
      if (!d.startsWith(year)) return false;
    }
    return true;
  });
}

function sortResults(items: TmdbListResult[], sort: string, relevance: boolean): TmdbListResult[] {
  if (relevance) return items; // keep API relevance order
  const sorted = [...items];
  switch (sort) {
    case "vote_average.desc":
      sorted.sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0));
      break;
    case "primary_release_date.desc":
      sorted.sort((a, b) =>
        (b.release_date ?? b.first_air_date ?? "").localeCompare(a.release_date ?? a.first_air_date ?? ""),
      );
      break;
    case "primary_release_date.asc":
      sorted.sort((a, b) =>
        (a.release_date ?? a.first_air_date ?? "").localeCompare(b.release_date ?? b.first_air_date ?? ""),
      );
      break;
    default:
      sorted.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
  }
  return sorted;
}

export default function SearchPage() {
  const f = useFilters();
  const debouncedQuery = useDebouncedValue(f.query.trim(), 300);

  const [items, setItems] = useState<CardItem[]>([]);
  const [page, setPage] = useState(1);
  const [maxPages, setMaxPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const genreOptions = useMemo(() => {
    const list = f.type === "tv" ? TV_GENRES : MOVIE_GENRES;
    return [{ value: "", label: "Any genre" }, ...list.map((g) => ({ value: String(g.id), label: g.name }))];
  }, [f.type]);

  // Reset + fetch page 1 whenever query/filters change.
  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        let results: TmdbListResult[] = [];
        let total = 1;

        if (debouncedQuery) {
          const typePath = f.type === "all" ? "search/multi" : f.type === "movie" ? "search/movie" : "search/tv";
          const data = await apiGet<TmdbPaged<TmdbListResult>>(typePath, {
            query: debouncedQuery,
            page: 1,
          });
          results = data.results;
          total = data.total_pages;
          results = applyFilters(results, f.type, f.genre, f.year);
          results = sortResults(results, f.sort, true);
        } else {
          const path = f.type === "tv" ? "discover/tv" : "discover/movie";
          const data = await apiGet<TmdbPaged<TmdbListResult>>(path, {
            with_genres: f.genre,
            sort_by: f.sort,
            ...(f.type === "tv"
              ? { first_air_date_year: f.year }
              : { primary_release_year: f.year }),
            page: 1,
          });
          results = data.results;
          total = data.total_pages;
        }

        if (id !== reqId.current) return;
        setItems(toCardItems(results));
        setPage(1);
        setMaxPages(Math.min(total, 500));
      } catch (e) {
        if (id === reqId.current) setError((e as Error).message || "Search failed.");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    })();
  }, [debouncedQuery, f.type, f.genre, f.year, f.sort]);

  const loadMore = async () => {
    if (loading) return;
    const id = ++reqId.current;
    const nextPage = page + 1;
    setLoading(true);
    setError(null);
    try {
      let results: TmdbListResult[] = [];
      if (debouncedQuery) {
        const typePath = f.type === "all" ? "search/multi" : f.type === "movie" ? "search/movie" : "search/tv";
        const data = await apiGet<TmdbPaged<TmdbListResult>>(typePath, {
          query: debouncedQuery,
          page: nextPage,
        });
        results = sortResults(applyFilters(data.results, f.type, f.genre, f.year), f.sort, true);
      } else {
        const path = f.type === "tv" ? "discover/tv" : "discover/movie";
        const data = await apiGet<TmdbPaged<TmdbListResult>>(path, {
          with_genres: f.genre,
          sort_by: f.sort,
          ...(f.type === "tv"
            ? { first_air_date_year: f.year }
            : { primary_release_year: f.year }),
          page: nextPage,
        });
        results = data.results;
      }
      if (id !== reqId.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((p) => `${p.mediaType}-${p.id}`));
        const merged = [...prev];
        for (const card of toCardItems(results)) {
          const key = `${card.mediaType}-${card.id}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(card);
          }
        }
        return merged;
      });
      setPage(nextPage);
    } catch (e) {
      if (id === reqId.current) setError((e as Error).message || "Could not load more.");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pt-8 pb-14 sm:px-6 lg:px-10">
      <h1 className="text-display text-4xl text-white sm:text-6xl">Search</h1>
      <p className="mt-2 text-zinc-400">
        Instant results from TMDb — filter by type, genre, year and sort order.
      </p>

      {/* Search box */}
      <div className="mt-6 relative">
        <input
          ref={inputRef}
          data-tv-focus
          type="search"
          value={f.query}
          onChange={(e) => f.setQuery(e.target.value)}
          placeholder="Search movies & TV shows…"
          aria-label="Search movies and TV shows"
          className="glass-strong w-full rounded-2xl px-6 py-5 pr-14 text-lg text-white placeholder:text-zinc-500 outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:text-xl"
        />
        <span className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 text-2xl text-zinc-400">
          🔍
        </span>
      </div>

      {/* Filters */}
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="flex gap-2">
          {([
            ["all", "All"],
            ["movie", "Movies"],
            ["tv", "TV Shows"],
          ] as [TypeFilter, string][]).map(([value, label]) => (
            <button
              key={value}
              data-tv-focus
              onClick={() => {
                f.setType(value);
                if (f.genre && value === "tv" && !TV_GENRES.some((g) => String(g.id) === f.genre)) f.setGenre("");
                if (f.genre && value === "movie" && !MOVIE_GENRES.some((g) => String(g.id) === f.genre)) f.setGenre("");
              }}
              className={`rounded-full px-5 py-3 font-semibold transition-colors ${
                f.type === value ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Select
          label="Genre"
          value={f.genre}
          onChange={f.setGenre}
          options={genreOptions}
          className="w-52"
        />
        <Select
          label="Year"
          value={f.year}
          onChange={f.setYear}
          options={[{ value: "", label: "Any year" }, ...YEARS.map((y) => ({ value: y, label: y }))]}
          className="w-40"
        />
        <Select
          label="Sort by"
          value={f.sort}
          onChange={f.setSort}
          options={[
            ...(debouncedQuery ? [{ value: "popularity.desc", label: "Relevance" }] : []),
            ...SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          ]}
          className="w-52"
        />

        {(f.query || f.genre || f.year) && (
          <Button
            variant="ghost"
            onClick={() => {
              f.setQuery("");
              f.setGenre("");
              f.setYear("");
              f.setType("all");
              f.setSort("popularity.desc");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Active filter chips */}
      <div className="mt-3 flex flex-wrap gap-2 text-xs text-zinc-400">
        {f.genre && (
          <span className="rounded-full bg-white/10 px-3 py-1">
            Genre: {genreNames([Number(f.genre)])[0] ?? f.genre}
          </span>
        )}
        {f.year && <span className="rounded-full bg-white/10 px-3 py-1">Year: {f.year}</span>}
      </div>

      {/* Results */}
      <div className="mt-8">
        {error && (
          <div className="mb-6 text-center">
            <p className="mb-3 text-red-300">{error}</p>
            <Button onClick={() => loadMore()} variant="secondary">Retry</Button>
          </div>
        )}

        <MediaGrid
          items={items}
          emptyMessage={
            loading
              ? ""
              : debouncedQuery
                ? `No results for “${debouncedQuery}” with these filters.`
                : "No titles match these filters."
          }
        />

        {loading && (
          <div className="mt-6">
            <Spinner label={debouncedQuery ? "Searching" : "Loading"} />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
              {Array.from({ length: 6 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          </div>
        )}

        {!loading && items.length > 0 && page < maxPages && (
          <div className="mt-10 flex justify-center">
            <Button onClick={loadMore} size="lg" variant="secondary" className="min-w-[220px]">
              Load more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
