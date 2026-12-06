import Link from "next/link";
import { MOVIE_GENRES, TV_GENRES } from "@/lib/genres";

/**
 * Genre discovery chips (server component). Each chip deep-links into the
 * genre browser with the right tab + genre preselected.
 */
export function GenreChips() {
  const chips = [
    ...MOVIE_GENRES.slice(0, 6).map((g) => ({ ...g, type: "movie" as const })),
    ...TV_GENRES.slice(0, 4).map((g) => ({ ...g, type: "tv" as const })),
  ];

  return (
    <section className="px-4 pt-2 pb-4 sm:px-6 lg:px-10">
      <h2 className="text-display mb-3 text-2xl text-white sm:text-3xl">
        <span
          className="mr-3 inline-block h-4 w-[3px] translate-y-[1px] rounded-full bg-accent align-middle"
          aria-hidden
        />
        Explore by Genre
      </h2>
      <div className="flex flex-wrap gap-2">
        {chips.map((g) => (
          <Link
            key={`${g.type}-${g.id}`}
            href={`/genres?type=${g.type}&genre=${g.id}`}
            data-tv-focus
            className="glass rounded-full px-4 py-2 text-sm font-semibold text-zinc-200 hover:bg-white/12 hover:text-white"
          >
            {g.name}
          </Link>
        ))}
        <Link
          href="/genres"
          data-tv-focus
          className="rounded-full border border-accent/35 bg-accent/10 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-accent/20"
        >
          All genres →
        </Link>
      </div>
    </section>
  );
}
