import type { Metadata } from "next";
import {
  getAnimeMovies,
  getAnimeSeries,
} from "@/lib/tmdb";
import { toCardItems } from "@/lib/map";
import { RowSection } from "@/components/content/RowSection";
import { PageHeader } from "@/components/ui/PageHeader";
import { LinkButton } from "@/components/ui/Button";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Anime",
  description:
    "Popular anime series and movies — real metadata from TMDb, playable through the CINEMA+ player.",
};

export default async function AnimePage() {
  const [popularSeries, popularMovies, topSeries, topMovies] = await Promise.all([
    getAnimeSeries(1, "popularity.desc"),
    getAnimeMovies(1, "popularity.desc"),
    getAnimeSeries(1, "vote_average.desc"),
    getAnimeMovies(1, "vote_average.desc"),
  ]);

  return (
    <div className="pb-12">
      <PageHeader
        title="Anime"
        subtitle="Hand-picked animation from Japan — series and films, powered by TMDb."
      >
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/anime/tv" variant="secondary" size="sm">
            Browse all series
          </LinkButton>
          <LinkButton href="/anime/movies" variant="secondary" size="sm">
            Browse all movies
          </LinkButton>
        </div>
      </PageHeader>

      <div className="space-y-4">
        <RowSection
          title="Popular Anime Series"
          items={toCardItems(popularSeries.results.slice(0, 18))}
          seeAllHref="/anime/tv"
        />
        <RowSection
          title="Popular Anime Movies"
          items={toCardItems(popularMovies.results.slice(0, 18))}
          seeAllHref="/anime/movies"
        />
        <RowSection
          title="Highest Rated Anime Series"
          items={toCardItems(topSeries.results.slice(0, 18))}
          seeAllHref="/anime/tv"
        />
        <RowSection
          title="Highest Rated Anime Movies"
          items={toCardItems(topMovies.results.slice(0, 18))}
          seeAllHref="/anime/movies"
        />
      </div>
    </div>
  );
}
