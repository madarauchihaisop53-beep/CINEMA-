import Link from "next/link";
import Image from "next/image";
import { tmdbImageUrl } from "@/lib/images";
import { formatRating, formatYear } from "@/lib/format";

export interface PosterCardItem {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  voteAverage: number;
  year?: string;
  subtitle?: string;
  progressPercent?: number;
  href?: string;
}

export function PosterCard({ item }: { item: PosterCardItem }) {
  const href = item.href ?? (item.mediaType === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`);
  const poster = tmdbImageUrl(item.posterPath, "w342");

  return (
    <Link
      href={href}
      data-tv-focus
      className="poster-card group block rounded-xl focus-visible:outline-none"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-panel shadow-lg shadow-black/40">
        {poster ? (
          <Image
            src={poster}
            alt={item.title}
            fill
            sizes="(max-width: 640px) 42vw, (max-width: 1024px) 28vw, 200px"
            loading="lazy"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-4xl text-zinc-600">
            🎞️
          </div>
        )}

        {/* rating pill */}
        {item.voteAverage > 0 && (
          <span className="absolute top-2 right-2 rounded-md bg-black/75 px-2 py-1 text-xs font-bold text-amber-300 backdrop-blur-sm">
            ★ {formatRating(item.voteAverage)}
          </span>
        )}

        {/* bottom gradient + title */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 pt-8">
          <p className="line-clamp-2 text-sm leading-tight font-semibold text-white">{item.title}</p>
          <p className="mt-0.5 text-xs text-zinc-300">
            {item.subtitle ?? formatYear(item.year)}
          </p>
        </div>

        {/* progress bar (continue watching) */}
        {typeof item.progressPercent === "number" && item.progressPercent > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/20">
            <div
              className="progress-bar h-full rounded-r-full"
              style={{ width: `${Math.min(100, item.progressPercent)}%` }}
            />
          </div>
        )}
      </div>
    </Link>
  );
}
