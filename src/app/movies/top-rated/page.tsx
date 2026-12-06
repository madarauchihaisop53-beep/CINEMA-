import type { Metadata } from "next";
import { getTopRatedMovies } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = { title: "Top Rated Movies" };

export default async function TopRatedMoviesPage() {
  const data = await getTopRatedMovies(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Top Rated Movies"
        subtitle="The highest-rated movies of all time."
        backHref="/movies"
        backLabel="Movies"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="movie/top_rated"
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="movie"
        />
      </div>
    </div>
  );
}
