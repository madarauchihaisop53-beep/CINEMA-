import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMovieDetails, TmdbError, yearOf } from "@/lib/tmdb";
import { WatchDataRegistrar } from "@/components/player/WatchSurface";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  try {
    const movie = await getMovieDetails(id);
    return { title: `Watch ${movie.title}` };
  } catch {
    return { title: "Watch" };
  }
}

export default async function WatchMoviePage({ params }: Props) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let movie;
  try {
    movie = await getMovieDetails(id);
  } catch (err) {
    if (err instanceof TmdbError && err.status === 404) notFound();
    throw err;
  }

  return (
    <WatchDataRegistrar
      media={{ type: "movie", id: movie.id }}
      title={movie.title}
      subtitle={movie.tagline || undefined}
      overview={movie.overview}
      posterPath={movie.poster_path}
      backdropPath={movie.backdrop_path}
      detailsHref={`/movie/${movie.id}`}
      watchlistItem={{
        id: movie.id,
        mediaType: "movie",
        title: movie.title,
        posterPath: movie.poster_path,
        backdropPath: movie.backdrop_path,
        voteAverage: movie.vote_average,
        year: yearOf(movie),
      }}
    />
  );
}
