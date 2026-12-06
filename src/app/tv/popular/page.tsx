import type { Metadata } from "next";
import { getPopularTv } from "@/lib/tmdb";
import { PageHeader } from "@/components/ui/PageHeader";
import { PaginatedGrid } from "@/components/content/PaginatedGrid";

export const revalidate = 3600;

export const metadata: Metadata = { title: "Popular TV Shows" };

export default async function PopularTvPage() {
  const data = await getPopularTv(1);
  return (
    <div className="pb-14">
      <PageHeader
        title="Popular TV Shows"
        subtitle="The most-watched series right now."
        backHref="/tv"
        backLabel="TV Shows"
      />
      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <PaginatedGrid
          endpoint="tv/popular"
          initialItems={data.results}
          initialPage={data.page}
          totalPages={Math.min(data.total_pages, 500)}
          mediaType="tv"
        />
      </div>
    </div>
  );
}
