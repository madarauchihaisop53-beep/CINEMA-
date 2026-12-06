import { Suspense } from "react";
import {
  getTrending,
  getPopularMovies,
  getTopRatedMovies,
  getNowPlayingMovies,
  getPopularTv,
  getOnTheAirTv,
  getAiringTodayTv,
  getAnimeMovies,
  getAnimeSeries,
} from "@/lib/tmdb";
import { MOVIE_GENRES } from "@/lib/genres";
import { toCardItems } from "@/lib/map";
import { Hero } from "@/components/content/Hero";
import { RowSection } from "@/components/content/RowSection";
import { GenreChips } from "@/components/content/GenreChips";
import { RowSkeleton } from "@/components/ui/Spinner";
import {
  ContinueWatchingRow,
  WatchlistRow,
  LibraryHint,
} from "@/components/content/LibraryRows";

export const revalidate = 3600;

export default async function HomePage() {
  const [
    trendingMovies,
    trendingTv,
    popularMovies,
    topRatedMovies,
    nowPlaying,
    popularTv,
    onAir,
    airingToday,
    animeSeries,
    animeMovies,
  ] = await Promise.all([
    getTrending("movie", "week", 1),
    getTrending("tv", "week", 1),
    getPopularMovies(1),
    getTopRatedMovies(1),
    getNowPlayingMovies(1),
    getPopularTv(1),
    getOnTheAirTv(1),
    getAiringTodayTv(1),
    getAnimeSeries(1),
    getAnimeMovies(1),
  ]);

  const featured =
    trendingMovies.results.find(
      (m) => m.backdrop_path && m.overview && (m.vote_average ?? 0) > 6.5,
    ) ?? trendingMovies.results[0];

  const featuredGenreNames = (featured?.genre_ids ?? [])
    .map((id) => MOVIE_GENRES.find((g) => g.id === id)?.name)
    .filter((n): n is string => !!n);

  const recentlyAdded = [
    ...nowPlaying.results.slice(0, 10),
    ...airingToday.results.slice(0, 10),
  ];

  return (
    <div className="pb-10">
      {featured && <Hero item={featured} mediaType="movie" genres={featuredGenreNames} />}

      <LibraryHint />

      <div className="mt-6 space-y-4">
        <Suspense fallback={<RowSkeleton />}>
          <ContinueWatchingRow />
        </Suspense>
        <Suspense fallback={<RowSkeleton />}>
          <WatchlistRow />
        </Suspense>

        <RowSection
          title="Trending Movies"
          items={toCardItems(trendingMovies.results.slice(0, 18))}
          seeAllHref="/movies/trending"
        />
        <RowSection
          title="Trending TV Shows"
          items={toCardItems(trendingTv.results.slice(0, 18))}
          seeAllHref="/tv"
        />

        <RowSection
          title="Popular Anime Series"
          items={toCardItems(animeSeries.results.slice(0, 18))}
          seeAllHref="/anime/tv"
        />
        <RowSection
          title="Popular Anime Movies"
          items={toCardItems(animeMovies.results.slice(0, 18))}
          seeAllHref="/anime/movies"
        />

        <GenreChips />

        <RowSection
          title="Popular Movies"
          items={toCardItems(popularMovies.results.slice(0, 18))}
          seeAllHref="/movies/popular"
        />
        <RowSection
          title="Popular TV Shows"
          items={toCardItems(popularTv.results.slice(0, 18))}
          seeAllHref="/tv/popular"
        />
        <RowSection
          title="Top Rated Movies"
          items={toCardItems(topRatedMovies.results.slice(0, 18))}
          seeAllHref="/movies/top-rated"
        />
        <RowSection
          title="Recently Added"
          items={toCardItems(recentlyAdded)}
          seeAllHref="/movies/latest"
        />
        <RowSection
          title="On The Air"
          items={toCardItems(onAir.results.slice(0, 18))}
          seeAllHref="/tv"
        />
      </div>
    </div>
  );
}
