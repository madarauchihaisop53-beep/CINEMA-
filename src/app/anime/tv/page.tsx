import type { Metadata } from "next";
import { getAnimeSeries } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Anime Series",
  description: "Browse anime series on CINEMA+ — real metadata from TMDb.",
};

export default async function AnimeTvPage() {
  const data = await getAnimeSeries(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Anime Series"
        subtitle="Japanese animation series, sorted by popularity."
        backHref="/anime"
        backLabel="Anime"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="discover/tv"
          params={{
            with_genres: "16",
            with_original_language: "ja",
            sort_by: "popularity.desc",
            include_adult: "false",
          }}
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="tv"
        />
      </div>
    </div>
  );
}
