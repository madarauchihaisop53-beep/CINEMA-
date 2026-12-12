import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTvDetails, getTvSeason, TmdbError, yearOf } from "@/lib/tmdb";
import { WatchDataRegistrar } from "@/components/player/WatchSurface";
import { categorizeTitle, nxshaPlayback } from "@/lib/providers/router";
import type { PlaybackDescriptor } from "@/lib/providers/types";
import { resolveTmdbToAniList, type SeasonPlanInput } from "@/lib/anilist";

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

  // Strict provider routing: anime series/episodes go to MegaPlay (never
  // NXSHA); everything else plays through NXSHA. Resolution failure still
  // stays on MegaPlay (honest error state) — no cross-provider fallback.
  let playback: PlaybackDescriptor = nxshaPlayback();
  const category = categorizeTitle({
    mediaType: "tv",
    genres: show.genres,
    originalLanguage: show.original_language,
  });
  if (category === "anime") {
    const seasons: SeasonPlanInput[] = show.seasons
      .filter((s) => s.season_number > 0)
      .map((s) => ({
        seasonNumber: s.season_number,
        episodeCount: (s.season_number === seasonNum ? (seasonData?.episodes.length ?? s.episode_count) : s.episode_count) || 1,
        airYear: s.air_date ? Number(s.air_date.slice(0, 4)) || null : null,
      }));
    const resolved = await resolveTmdbToAniList({
      mediaType: "tv",
      title: show.name,
      originalTitle: show.original_name,
      seasons,
      seasonNumber: seasonNum,
      episodeNumber: episodeNum,
    }).catch(() => null);
    playback = {
      provider: "megaplay",
      anilistId: resolved?.anilistId ?? null,
      idMal: resolved?.idMal ?? null,
      episode: resolved?.episode ?? episodeNum,
      matchedTitle: resolved?.entryTitle ?? null,
    };
  }

  return (
    <WatchDataRegistrar
      media={{ type: "tv", id: show.id, season: seasonNum, episode: episodeNum }}
      playback={playback}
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
