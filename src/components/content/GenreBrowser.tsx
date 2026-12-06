"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MOVIE_GENRES, TV_GENRES } from "@/lib/genres";
import { apiGet } from "@/lib/client-api";
import type { TmdbPaged, TmdbListResult, MediaType } from "@/lib/tmdb";
import { toCardItems, CardItem } from "@/lib/map";
import { MediaGrid } from "./MediaGrid";
import { Button } from "@/components/ui/Button";
import { Spinner, CardSkeleton } from "@/components/ui/Spinner";

export function GenreBrowser() {
  const [mediaType, setMediaType] = useState<MediaType>("movie");
  const [genreId, setGenreId] = useState<number>(MOVIE_GENRES[0].id);
  const [items, setItems] = useState<CardItem[]>([]);
  const [page, setPage] = useState(1);
  const [maxPages, setMaxPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  // Deep-link support: /genres?type=movie&genre=28 opens that tab + genre.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const type = params.get("type");
      const genre = Number(params.get("genre"));
      if (type === "movie" || type === "tv") setMediaType(type);
      const list = type === "tv" ? TV_GENRES : MOVIE_GENRES;
      if (Number.isFinite(genre) && genre > 0 && list.some((g) => g.id === genre)) {
        setGenreId(genre);
      }
    } catch {
      /* keep defaults */
    }
  }, []);

  const genres = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;

  const load = useCallback(
    async (reset: boolean) => {
      const id = ++reqId.current;
      const nextPage = reset ? 1 : page + 1;
      setLoading(true);
      setError(null);
      try {
        const data = await apiGet<TmdbPaged<TmdbListResult>>(`discover/${mediaType}`, {
          with_genres: String(genreId),
          sort_by: "popularity.desc",
          page: nextPage,
        });
        if (id !== reqId.current) return;
        const cards = toCardItems(data.results);
        setItems((prev) => (reset ? cards : [...prev, ...cards]));
        setPage(nextPage);
        setMaxPages(data.total_pages ?? nextPage);
      } catch (e) {
        if (id === reqId.current) setError((e as Error).message || "Could not load titles.");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    [mediaType, genreId, page],
  );

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaType, genreId]);

  const switchType = (t: MediaType) => {
    if (t === mediaType) return;
    setMediaType(t);
    setGenreId(t === "movie" ? MOVIE_GENRES[0].id : TV_GENRES[0].id);
    setItems([]);
  };

  return (
    <div>
      {/* Movies / TV tabs */}
      <div className="mb-5 flex gap-2">
        {(["movie", "tv"] as MediaType[]).map((t) => (
          <button
            key={t}
            data-tv-focus
            onClick={() => switchType(t)}
            className={`rounded-xl px-6 py-3 font-bold transition-colors ${
              mediaType === t ? "bg-accent text-accent-ink" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            {t === "movie" ? "Movies" : "TV Shows"}
          </button>
        ))}
      </div>

      {/* Genre chips */}
      <div className="mb-8 flex flex-wrap gap-2">
        {genres.map((g) => (
          <button
            key={g.id}
            data-tv-focus
            onClick={() => setGenreId(g.id)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              genreId === g.id
                ? "border-accent bg-accent text-accent-ink"
                : "border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/10"
            }`}
          >
            {g.name}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-6 text-center">
          <p className="mb-3 text-red-300">{error}</p>
          <Button onClick={() => load(true)} variant="secondary">Retry</Button>
        </div>
      )}

      <MediaGrid items={items} emptyMessage="No titles in this genre yet." />

      {loading && (
        <div className="mt-6">
          <Spinner label="Loading" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {Array.from({ length: 6 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        </div>
      )}

      {!loading && page < maxPages && items.length > 0 && (
        <div className="mt-10 flex justify-center">
          <Button onClick={() => load(false)} size="lg" variant="secondary" className="min-w-[220px]">
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
