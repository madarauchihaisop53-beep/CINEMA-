import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  getTvDetails,
  getTvCredits,
  getSimilarTv,
  getTvSeason,
  tmdbImageUrl,
  TmdbError,
  yearOf,
} from "@/lib/tmdb";
import { toCardItems } from "@/lib/map";
import { formatRating, formatDate } from "@/lib/format";
import { CastRow } from "@/components/content/CastRow";
import { RowSection } from "@/components/content/RowSection";
import { WatchlistButton } from "@/components/content/WatchlistButton";
import { TvPlayButtons } from "@/components/content/PlayButtons";
import { SeasonsSection } from "@/components/content/SeasonsSection";

export const revalidate = 3600;

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  try {
    const show = await getTvDetails(id);
    return {
      title: show.name,
      description: show.overview || `Watch ${show.name} on CINEMA+.`,
    };
  } catch {
    return { title: "TV Show" };
  }
}

function firstRealSeason(seasons: { season_number: number; episode_count: number }[]): number {
  const sorted = [...seasons]
    .filter((s) => s.episode_count > 0 && s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number);
  return sorted[0]?.season_number ?? 1;
}

export default async function TvDetailsPage({ params }: Props) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let show, credits, similar;
  try {
    [show, credits, similar] = await Promise.all([
      getTvDetails(id),
      getTvCredits(id),
      getSimilarTv(id),
    ]);
  } catch (err) {
    if (err instanceof TmdbError && err.status === 404) notFound();
    throw err;
  }

  const startSeason = firstRealSeason(show.seasons);
  const seasonData = await getTvSeason(show.id, startSeason).catch(() => null);

  const backdrop = tmdbImageUrl(show.backdrop_path, "w1280");
  const poster = tmdbImageUrl(show.poster_path, "w500");

  return (
    <div className="pb-14">
      <section className="relative min-h-[52vh] w-full overflow-hidden">
        {backdrop && (
          <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover object-top" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/40 to-transparent" />

        <div className="relative mx-auto flex w-full max-w-[1800px] flex-col gap-8 px-4 pt-12 pb-10 sm:px-6 lg:flex-row lg:px-10 lg:pt-16">
          <div className="relative mx-auto aspect-[2/3] w-52 shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/60 sm:w-64 lg:mx-0 lg:w-72">
            {poster ? (
              <Image src={poster} alt={show.name} fill priority sizes="288px" className="object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-5xl text-zinc-600">🎞️</div>
            )}
          </div>

          <div className="flex-1">
            <h1 className="cine-shadow text-display text-5xl text-white sm:text-7xl">{show.name}</h1>
            {show.tagline && <p className="mt-2 text-lg italic text-accent">{show.tagline}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-200">
              {show.vote_average > 0 && (
                <span className="rounded-md bg-amber-400/15 px-2.5 py-1 text-amber-300">
                  ★ {formatRating(show.vote_average)}
                </span>
              )}
              <span className="rounded-md bg-white/10 px-2.5 py-1">
                {yearOf(show) || "TBA"}
                {show.last_air_date ? ` – ${yearOf({ ...show, first_air_date: show.last_air_date })}` : ""}
              </span>
              <span className="rounded-md bg-white/10 px-2.5 py-1">
                {show.number_of_seasons} season{show.number_of_seasons === 1 ? "" : "s"}
              </span>
              <span className="rounded-md bg-white/10 px-2.5 py-1">{show.number_of_episodes} episodes</span>
              {show.status && <span className="rounded-md bg-white/10 px-2.5 py-1">{show.status}</span>}
              {show.genres.map((g) => (
                <span key={g.id} className="rounded-md bg-white/10 px-2.5 py-1">{g.name}</span>
              ))}
            </div>

            {show.overview && (
              <p className="mt-5 max-w-3xl text-base leading-relaxed text-zinc-200 sm:text-lg">
                {show.overview}
              </p>
            )}

            <div className="mt-7">
              <TvPlayButtons tvId={show.id} startSeason={startSeason} startEpisode={1} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <WatchlistButton
                item={{
                  id: show.id,
                  mediaType: "tv",
                  title: show.name,
                  posterPath: show.poster_path,
                  backdropPath: show.backdrop_path,
                  voteAverage: show.vote_average,
                  year: yearOf(show),
                }}
              />
            </div>

            <p className="mt-4 text-xs text-zinc-500">
              First aired {formatDate(show.first_air_date)}
              {show.networks.length > 0 && <> · {show.networks.map((n) => n.name).join(", ")}</>}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-10">
        <SeasonsSection
          tvId={show.id}
          seasons={show.seasons}
          currentSeason={startSeason}
          currentEpisode={1}
          seasonData={seasonData}
        />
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
