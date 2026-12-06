"use client";

import { useRouter } from "next/navigation";
import type { TmdbSeasonDetails, TmdbSeasonSummary } from "@/lib/tmdb";
import { EpisodeList } from "@/components/player/EpisodeList";

/** Season & episode browser on the TV show details page. */
export function SeasonsSection({
  tvId,
  seasons,
  currentSeason,
  currentEpisode,
  seasonData,
}: {
  tvId: number;
  seasons: TmdbSeasonSummary[];
  currentSeason: number;
  currentEpisode: number;
  seasonData?: TmdbSeasonDetails | null;
}) {
  const router = useRouter();
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-display text-3xl text-white">Seasons & Episodes</h2>
      <div className="max-w-3xl">
        <EpisodeList
          tvId={tvId}
          seasons={seasons}
          currentSeason={currentSeason}
          currentEpisode={currentEpisode}
          seasonData={seasonData}
          onPlay={(season, episode) => router.push(`/watch/tv/${tvId}/${season}/${episode}`)}
        />
      </div>
    </section>
  );
}
