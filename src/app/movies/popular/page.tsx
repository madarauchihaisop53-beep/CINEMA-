import type { Metadata } from "next";
import { getPopularMovies } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = { title: "Popular Movies" };

export default async function PopularMoviesPage() {
  const data = await getPopularMovies(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Popular Movies"
        subtitle="The most popular titles on TMDb right now."
        backHref="/movies"
        backLabel="Movies"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="movie/popular"
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="movie"
        />
      </div>
    </div>
  );
}
