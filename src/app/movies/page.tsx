import type { Metadata } from "next";
import {
  getTrending,
  getPopularMovies,
  getTopRatedMovies,
  getNowPlayingMovies,
  getUpcomingMovies,
} from "@/lib/tmdb";
import { toCardItems } from "@/lib/map";
import { PageHeader } from "@/components/ui/PageHeader";
import { RowSection } from "@/components/content/RowSection";
import { LinkButton } from "@/components/ui/Button";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Movies",
  description: "Trending, popular, top-rated and recently released movies on CINEMA+.",
};

export default async function MoviesHubPage() {
  const [trending, popular, topRated, nowPlaying, upcoming] = await Promise.all([
    getTrending("movie", "week", 1),
    getPopularMovies(1),
    getTopRatedMovies(1),
    getNowPlayingMovies(1),
    getUpcomingMovies(1),
  ]);

  return (
    <div className="pb-12">
      <PageHeader
        title="Movies"
        subtitle="Everything worth watching — pick a collection or browse by genre."
      >
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/movies/trending" variant="secondary">Trending</LinkButton>
          <LinkButton href="/movies/popular" variant="secondary">Popular</LinkButton>
          <LinkButton href="/movies/top-rated" variant="secondary">Top rated</LinkButton>
          <LinkButton href="/movies/latest" variant="secondary">Recently released</LinkButton>
        </div>
      </PageHeader>

      <div className="space-y-4">
        <RowSection
          title="Trending Movies"
          items={toCardItems(trending.results.slice(0, 18))}
          seeAllHref="/movies/trending"
        />
        <RowSection
          title="Popular Movies"
          items={toCardItems(popular.results.slice(0, 18))}
          seeAllHref="/movies/popular"
        />
        <RowSection
          title="Top Rated Movies"
          items={toCardItems(topRated.results.slice(0, 18))}
          seeAllHref="/movies/top-rated"
        />
        <RowSection
          title="Recently Released"
          items={toCardItems(nowPlaying.results.slice(0, 18))}
          seeAllHref="/movies/latest"
        />
        <RowSection
          title="Coming Soon"
          items={toCardItems(upcoming.results.slice(0, 18))}
        />
      </div>
    </div>
  );
}
