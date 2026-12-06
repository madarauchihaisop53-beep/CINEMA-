"use client";

import { useWatchlist } from "@/hooks/useLibrary";
import { PageHeader } from "@/components/ui/PageHeader";
import { MediaGrid } from "@/components/content/MediaGrid";
import { EmptyState } from "@/components/ui/ErrorState";
import { Button } from "@/components/ui/Button";
import { toggleWatchlist } from "@/lib/storage";

export default function WatchlistPage() {
  const items = useWatchlist();

  return (
    <div className="pb-14">
      <PageHeader
        title="My List"
        subtitle="Saved on this device — no account required. Remove anything with one click."
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        {items.length === 0 ? (
          <EmptyState
            title="Your list is empty"
            message="Browse movies and shows, open a title and press “My List” to save it here."
            ctaHref="/movies"
            ctaLabel="Browse movies"
          />
        ) : (
          <>
            <MediaGrid
              items={items.map((w) => ({
                id: w.id,
                mediaType: w.mediaType,
                title: w.title,
                posterPath: w.posterPath,
                voteAverage: w.voteAverage,
                year: w.year,
              }))}
            />
            <div className="mt-10 flex justify-center">
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm("Remove all titles from My List?")) {
                    items.forEach((i) => toggleWatchlist(i));
                  }
                }}
              >
                Clear My List
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
