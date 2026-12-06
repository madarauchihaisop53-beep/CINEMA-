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
      className="poster-card group block rounded-2xl focus-visible:outline-none"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-panel shadow-[0_10px_28px_rgba(0,0,0,0.45)] ring-1 ring-white/8 transition-all duration-300 group-hover:ring-white/25">
        {poster ? (
          <Image
            src={poster}
            alt={item.title}
            fill
            sizes="(max-width: 640px) 42vw, (max-width: 1024px) 28vw, 200px"
            loading="lazy"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-4xl text-zinc-600">
            🎞️
          </div>
        )}

        {/* rating pill */}
        {item.voteAverage > 0 && (
          <span className="absolute top-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-amber-300 ring-1 ring-white/10 backdrop-blur-sm">
            ★ {formatRating(item.voteAverage)}
          </span>
        )}

        {/* bottom gradient + title */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/45 to-transparent p-3 pt-10">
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
