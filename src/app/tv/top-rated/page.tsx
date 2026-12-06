import type { Metadata } from "next";
import { getTopRatedTv } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = { title: "Top Rated TV Shows" };

export default async function TopRatedTvPage() {
  const data = await getTopRatedTv(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Top Rated TV Shows"
        subtitle="The highest-rated series of all time."
        backHref="/tv"
        backLabel="TV Shows"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="tv/top_rated"
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="tv"
        />
      </div>
    </div>
  );
}
