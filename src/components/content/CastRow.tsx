import Image from "next/image";
import { tmdbImageUrl, type TmdbCastMember, type TmdbCrewMember } from "@/lib/tmdb";

/** Horizontal cast strip (server-rendered, scrolls with touch/mouse/remote). */
export function CastRow({ cast, crew }: { cast: TmdbCastMember[]; crew?: TmdbCrewMember[] }) {
  const directors = (crew ?? []).filter((c) => c.job === "Director").map((c) => c.name);
  const creators = (crew ?? []).filter((c) => c.job === "Creator").map((c) => c.name);

  if (cast.length === 0 && directors.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="mb-3 text-display text-3xl text-white">Cast</h2>
      {directors.length > 0 && (
        <p className="mb-3 text-sm text-zinc-400">
          <span className="text-zinc-500">Directed by </span>
          <span className="font-semibold text-zinc-200">{directors.slice(0, 3).join(", ")}</span>
        </p>
      )}
      {creators.length > 0 && (
        <p className="mb-3 text-sm text-zinc-400">
          <span className="text-zinc-500">Created by </span>
          <span className="font-semibold text-zinc-200">{creators.slice(0, 3).join(", ")}</span>
        </p>
      )}

      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-3">
        {cast.slice(0, 20).map((person) => {
          const photo = tmdbImageUrl(person.profile_path, "w185");
          return (
            <div key={`${person.id}-${person.character}`} className="w-[110px] shrink-0 text-center sm:w-[130px]">
              <div className="relative mx-auto aspect-[2/3] overflow-hidden rounded-xl bg-panel">
                {photo ? (
                  <Image
                    src={photo}
                    alt={person.name}
                    fill
                    sizes="130px"
                    loading="lazy"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-3xl text-zinc-600">👤</div>
                )}
              </div>
              <p className="mt-2 text-sm font-semibold text-white">{person.name}</p>
              <p className="mt-0.5 line-clamp-1-2 text-xs text-zinc-400">{person.character}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
