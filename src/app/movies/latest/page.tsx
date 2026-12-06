import type { Metadata } from "next";
import { getNowPlayingMovies } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = { title: "Recently Released Movies" };

export default async function LatestMoviesPage() {
  const data = await getNowPlayingMovies(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Recently Released"
        subtitle="Fresh arrivals now playing in theaters and on home media."
        backHref="/movies"
        backLabel="Movies"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="movie/now_playing"
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="movie"
        />
      </div>
    </div>
  );
}
