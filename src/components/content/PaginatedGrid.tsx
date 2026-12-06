"use client";

import { useCallback, useRef, useState } from "react";
import { MediaGrid } from "./MediaGrid";import { Button } from "@/components/ui/Button";
import { Spinner, CardSkeleton } from "@/components/ui/Spinner";
import { apiGet } from "@/lib/client-api";
import type { TmdbPaged, TmdbListResult, MediaType } from "@/lib/tmdb";
import { toCardItems, CardItem } from "@/lib/map";

/**
 * Server-seeded, client-paginated poster grid.
 * `endpoint` is an allowlisted /api/tmdb path (e.g. "movie/popular").
 */
export function PaginatedGrid({
  endpoint,
  initialItems,
  initialPage = 1,
  totalPages,
  mediaType,
  params,
  emptyMessage,
}: {
  endpoint: string;
  initialItems: TmdbListResult[];
  initialPage?: number;
  totalPages?: number;
  mediaType: MediaType;
  params?: Record<string, string | number | undefined>;
  emptyMessage?: string;
}) {
  const [items, setItems] = useState<CardItem[]>(() => toCardItems(initialItems));
  const [page, setPage] = useState(initialPage);
  const [maxPages, setMaxPages] = useState(totalPages ?? initialPage + 20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const loadMore = useCallback(async () => {
    if (loading) return;
    const nextPage = page + 1;
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<TmdbPaged<TmdbListResult>>(endpoint, {
        ...params,
        page: nextPage,
      });
      if (id !== reqId.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((p) => `${p.mediaType}-${p.id}`));
        const merged = [...prev];
        for (const card of toCardItems(data.results)) {
          const key = `${card.mediaType}-${card.id}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(card);
          }
        }
        return merged;
      });
      setPage(nextPage);
      setMaxPages(data.total_pages ?? nextPage);
    } catch (err) {
      if (id === reqId.current) {
        setError((err as Error).message || "Could not load more titles.");
      }
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [endpoint, params, page, loading]);

  const hasMore = page < maxPages;

  return (
    <div>
      <MediaGrid
        items={items}
        emptyMessage={emptyMessage ?? (mediaType === "movie" ? "No movies found." : "No TV shows found.")}
      />

      {loading && (
        <div className="mt-8">
          <Spinner label="Loading more" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {Array.from({ length: 6 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="mt-8 text-center">
          <p className="mb-4 text-red-300">{error}</p>
          <Button onClick={loadMore} variant="secondary">
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && hasMore && items.length > 0 && (
        <div className="mt-10 flex justify-center">
          <Button onClick={loadMore} size="lg" variant="secondary" className="min-w-[220px]">
            Load more
          </Button>
        </div>
      )}

      {!hasMore && items.length > 0 && (
        <p className="mt-10 text-center text-sm text-zinc-500">You’ve reached the end.</p>
      )}
    </div>
  );
}
