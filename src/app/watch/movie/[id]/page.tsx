import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMovieDetails, TmdbError, yearOf } from "@/lib/tmdb";
import { WatchDataRegistrar } from "@/components/player/WatchSurface";
import { categorizeTitle, nxshaPlayback } from "@/lib/providers/router";
import type { PlaybackDescriptor } from "@/lib/providers/types";
import { resolveTmdbToAniList } from "@/lib/anilist";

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

  // Strict provider routing: anime movies go to MegaPlay (never NXSHA);
  // everything else plays through NXSHA. Resolution failure still stays on
  // MegaPlay (the player shows an honest error) — no cross-provider fallback.
  let playback: PlaybackDescriptor = nxshaPlayback();
  const category = categorizeTitle({
    mediaType: "movie",
    genres: movie.genres,
    originalLanguage: movie.original_language,
  });
  if (category === "anime") {
    const resolved = await resolveTmdbToAniList({
      mediaType: "movie",
      title: movie.title,
      originalTitle: movie.original_title,
      year: Number(yearOf(movie)) || undefined,
    }).catch(() => null);
    playback = {
      provider: "megaplay",
      anilistId: resolved?.anilistId ?? null,
      idMal: resolved?.idMal ?? null,
      episode: resolved?.episode ?? 1,
      matchedTitle: resolved?.entryTitle ?? null,
    };
  }

  return (
    <WatchDataRegistrar
      media={{ type: "movie", id: movie.id }}
      playback={playback}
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
