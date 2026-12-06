import type { Metadata } from "next";
import {
  getTrending,
  getPopularTv,
  getTopRatedTv,
  getOnTheAirTv,
} from "@/lib/tmdb";
import { toCardItems } from "@/lib/map";
import { PageHeader } from "@/components/ui/PageHeader";
import { RowSection } from "@/components/content/RowSection";
import { LinkButton } from "@/components/ui/Button";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "TV Shows",
  description: "Trending, popular and top-rated TV shows on CINEMA+.",
};

export default async function TvHubPage() {
  const [trending, popular, topRated, onAir] = await Promise.all([
    getTrending("tv", "week", 1),
    getPopularTv(1),
    getTopRatedTv(1),
    getOnTheAirTv(1),
  ]);

  return (
    <div className="pb-12">
      <PageHeader
        title="TV Shows"
        subtitle="Series, seasons and episodes — with full episode navigation in the player."
      >
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/tv/popular" variant="secondary">Popular</LinkButton>
          <LinkButton href="/tv/top-rated" variant="secondary">Top rated</LinkButton>
        </div>
      </PageHeader>

      <div className="space-y-4">
        <RowSection
          title="Trending TV Shows"
          items={toCardItems(trending.results.slice(0, 18))}
          seeAllHref="/tv/popular"
        />
        <RowSection
          title="Popular TV Shows"
          items={toCardItems(popular.results.slice(0, 18))}
          seeAllHref="/tv/popular"
        />
        <RowSection
          title="Top Rated TV Shows"
          items={toCardItems(topRated.results.slice(0, 18))}
          seeAllHref="/tv/top-rated"
        />
        <RowSection
          title="On The Air"
          items={toCardItems(onAir.results.slice(0, 18))}
        />
      </div>
    </div>
  );
}
