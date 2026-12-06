import type { Metadata } from "next";
import { getTrending } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = { title: "Trending Movies" };

export default async function TrendingMoviesPage() {
  const data = await getTrending("movie", "week", 1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Trending Movies"
        subtitle="What everyone is watching this week."
        backHref="/movies"
        backLabel="Movies"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="trending/movie/week"
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="movie"
        />
      </div>
    </div>
  );
}
