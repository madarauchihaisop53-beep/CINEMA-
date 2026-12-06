import type { Metadata } from "next";
import { getAnimeMovies } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Anime Movies",
  description: "Browse anime films on CINEMA+ — real metadata from TMDb.",
};

export default async function AnimeMoviesPage() {
  const data = await getAnimeMovies(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Anime Movies"
        subtitle="Japanese animated films, sorted by popularity."
        backHref="/anime"
        backLabel="Anime"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="discover/movie"
          params={{
            with_genres: "16",
            with_original_language: "ja",
            sort_by: "popularity.desc",
            include_adult: "false",
          }}
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="movie"
        />
      </div>
    </div>
  );
}
