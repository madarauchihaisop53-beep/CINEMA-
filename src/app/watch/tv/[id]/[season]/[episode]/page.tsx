import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTvDetails, getTvSeason, TmdbError, yearOf } from "@/lib/tmdb";
import { WatchDataRegistrar } from "@/components/player/WatchSurface";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string; season: string; episode: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, season, episode } = await params;
  try {
    const show = await getTvDetails(id);
    return { title: `Watch ${show.name} · S${season} E${episode}` };
  } catch {
    return { title: "Watch" };
  }
}

export default async function WatchTvPage({ params }: Props) {
  const { id, season, episode } = await params;
  if (!/^\d+$/.test(id) || !/^\d{1,4}$/.test(season) || !/^\d{1,4}$/.test(episode)) notFound();

  const seasonNum = Number(season);
  const episodeNum = Number(episode);
  if (episodeNum < 1) notFound();

  let show;
  try {
    show = await getTvDetails(id);
  } catch (err) {
    if (err instanceof TmdbError && err.status === 404) notFound();
    throw err;
  }

  const seasonData = await getTvSeason(show.id, seasonNum).catch(() => null);
  const episodeMeta = seasonData?.episodes.find((e) => e.episode_number === episodeNum) ?? null;

  return (
    <WatchDataRegistrar
      media={{ type: "tv", id: show.id, season: seasonNum, episode: episodeNum }}
      title={show.name}
      subtitle={episodeMeta?.name ?? `Season ${seasonNum}, Episode ${episodeNum}`}
      overview={episodeMeta?.overview || show.overview}
      posterPath={episodeMeta?.still_path ?? show.poster_path}
      backdropPath={show.backdrop_path}
      detailsHref={`/tv/${show.id}`}
      watchlistItem={{
        id: show.id,
        mediaType: "tv",
        title: show.name,
        posterPath: show.poster_path,
        backdropPath: show.backdrop_path,
        voteAverage: show.vote_average,
        year: yearOf(show),
      }}
      tv={{
        tvId: show.id,
        seasons: show.seasons,
        currentSeason: seasonNum,
        currentEpisode: episodeNum,
        seasonData,
      }}
    />
  );
}
