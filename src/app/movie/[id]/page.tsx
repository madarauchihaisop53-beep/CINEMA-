import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  getMovieDetails,
  getMovieCredits,
  getSimilarMovies,
  tmdbImageUrl,
  TmdbError,
  yearOf,
} from "@/lib/tmdb";
import { toCardItems } from "@/lib/map";
import { formatRating, formatRuntime, formatDate } from "@/lib/format";
import { CastRow } from "@/components/content/CastRow";
import { RowSection } from "@/components/content/RowSection";
import { WatchlistButton } from "@/components/content/WatchlistButton";
import { MoviePlayButton } from "@/components/content/PlayButtons";
import { LinkButton } from "@/components/ui/Button";

export const revalidate = 3600;

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  try {
    const movie = await getMovieDetails(id);
    return {
      title: movie.title,
      description: movie.overview || `Watch ${movie.title} on CINEMA+.`,
    };
  } catch {
    return { title: "Movie" };
  }
}

export default async function MovieDetailsPage({ params }: Props) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let movie, credits, similar;
  try {
    [movie, credits, similar] = await Promise.all([
      getMovieDetails(id),
      getMovieCredits(id),
      getSimilarMovies(id),
    ]);
  } catch (err) {
    if (err instanceof TmdbError && (err.status === 404)) notFound();
    throw err;
  }

  const backdrop = tmdbImageUrl(movie.backdrop_path, "w1280");
  const poster = tmdbImageUrl(movie.poster_path, "w500");

  return (
    <div className="pb-14">
      {/* Hero */}
      <section className="relative min-h-[52vh] w-full overflow-hidden">
        {backdrop && (
          <Image
            src={backdrop}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-top"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/40 to-transparent" />

        <div className="relative mx-auto flex w-full max-w-[1800px] flex-col gap-8 px-4 pt-12 pb-10 sm:px-6 lg:flex-row lg:px-10 lg:pt-16">
          {/* Poster */}
          <div className="relative mx-auto aspect-[2/3] w-52 shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/60 sm:w-64 lg:mx-0 lg:w-72">
            {poster ? (
              <Image src={poster} alt={movie.title} fill priority sizes="288px" className="object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-5xl text-zinc-600">🎞️</div>
            )}
          </div>

          {/* Meta */}
          <div className="flex-1">
            <h1 className="cine-shadow text-display text-5xl text-white sm:text-7xl">{movie.title}</h1>
            {movie.tagline && <p className="mt-2 text-lg italic text-accent">{movie.tagline}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-200">
              {movie.vote_average > 0 && (
                <span className="rounded-md bg-amber-400/15 px-2.5 py-1 text-amber-300">
                  ★ {formatRating(movie.vote_average)}
                </span>
              )}
              <span className="rounded-md bg-white/10 px-2.5 py-1">{yearOf(movie) || "TBA"}</span>
              <span className="rounded-md bg-white/10 px-2.5 py-1">{formatRuntime(movie.runtime)}</span>
              <span className="rounded-md bg-white/10 px-2.5 py-1 uppercase">{movie.original_language}</span>
              {movie.status && <span className="rounded-md bg-white/10 px-2.5 py-1">{movie.status}</span>}
              {movie.genres.map((g) => (
                <span key={g.id} className="rounded-md bg-white/10 px-2.5 py-1">
                  {g.name}
                </span>
              ))}
            </div>

            {movie.overview && (
              <p className="mt-5 max-w-3xl text-base leading-relaxed text-zinc-200 sm:text-lg">
                {movie.overview}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <MoviePlayButton movieId={movie.id} />
              <WatchlistButton
                size="lg"
                item={{
                  id: movie.id,
                  mediaType: "movie",
                  title: movie.title,
                  posterPath: movie.poster_path,
                  backdropPath: movie.backdrop_path,
                  voteAverage: movie.vote_average,
                  year: yearOf(movie),
                }}
              />
              <LinkButton href="/search" variant="ghost" size="lg">
                Find similar
              </LinkButton>
            </div>

            <p className="mt-4 text-xs text-zinc-500">
              Released {formatDate(movie.release_date)} · Playback provided by the Nxsha embed player.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <CastRow cast={credits.cast} crew={credits.crew} />
        {similar.results.length > 0 && (
          <div className="mt-10">
            <RowSection title="More Like This" items={toCardItems(similar.results.slice(0, 18))} />
          </div>
        )}
      </div>
    </div>
  );
}
