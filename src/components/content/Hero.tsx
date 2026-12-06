import Image from "next/image";
import { LinkButton } from "@/components/ui/Button";
import { WatchlistButton } from "./WatchlistButton";
import { tmdbImageUrl, type TmdbListResult, type MediaType } from "@/lib/tmdb";
import { titleOf, yearOf } from "@/lib/tmdb";
import { formatRating } from "@/lib/format";
import type { WatchlistItem } from "@/lib/storage";

/**
 * Cinematic hero banner (server component). Play / Info / My List are real links
 * and a working localStorage toggle.
 */
export function Hero({
  item,
  mediaType,
  genres = [],
}: {
  item: TmdbListResult;
  mediaType: MediaType;
  genres?: string[];
}) {
  const backdrop =
    tmdbImageUrl(item.backdrop_path, "w1280") ?? tmdbImageUrl(item.poster_path, "w780");
  const title = titleOf(item);
  const watchHref =
    mediaType === "movie" ? `/watch/movie/${item.id}` : `/watch/tv/${item.id}/1/1`;
  const detailsHref = mediaType === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`;

  const watchlistItem: WatchlistItem = {
    id: item.id,
    mediaType,
    title,
    posterPath: item.poster_path,
    backdropPath: item.backdrop_path,
    voteAverage: item.vote_average ?? 0,
    year: yearOf(item),
    genreIds: item.genre_ids,
  };

  return (
    <section className="relative h-[68vh] min-h-[430px] w-full overflow-hidden sm:h-[78vh] lg:h-[86vh]">
      {backdrop && (
        <Image
          src={backdrop}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/92 via-ink/35 to-transparent" />

      <div className="hero-fade-in relative flex h-full max-w-[1800px] flex-col justify-end px-4 pb-12 sm:px-6 sm:pb-16 lg:px-10 lg:pb-20">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-200">
          <span className="eyebrow flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden /> Featured
          </span>
          {item.vote_average > 0 && (
            <span className="glass rounded-full px-3 py-1 text-amber-300">
              ★ {formatRating(item.vote_average)}
            </span>
          )}
          {yearOf(item) && <span className="glass rounded-full px-3 py-1">{yearOf(item)}</span>}
          <span className="glass rounded-full px-3 py-1 uppercase">{mediaType}</span>
          {genres.slice(0, 3).map((g) => (
            <span key={g} className="glass rounded-full px-3 py-1 text-zinc-200">
              {g}
            </span>
          ))}
        </div>

        <h1 className="cine-shadow text-display max-w-4xl text-5xl text-white sm:text-7xl lg:text-8xl">
          {title}
        </h1>

        {item.overview && (
          <p className="cine-shadow mt-4 max-w-2xl text-base leading-relaxed text-zinc-200 line-clamp-1-2 sm:text-lg">
            {item.overview}
          </p>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <LinkButton href={watchHref} size="lg" className="min-w-[160px]">
            <span aria-hidden>▶</span> Play
          </LinkButton>
          <LinkButton href={detailsHref} variant="secondary" size="lg">
            ⓘ More Info
          </LinkButton>
          <WatchlistButton item={watchlistItem} size="lg" />
        </div>
      </div>
    </section>
  );
}
