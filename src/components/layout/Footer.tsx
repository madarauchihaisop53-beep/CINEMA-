import Link from "next/link";
import { SITE_NAME } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-white/5 bg-black/40">
      <div className="mx-auto flex w-full max-w-[1800px] flex-col gap-4 px-4 pt-10 pb-28 text-sm text-zinc-400 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:pb-10">
        <div>
          <p className="text-display text-2xl text-white">
            CINEMA<span className="brand-gradient">+</span>
          </p>
          <p className="mt-1 max-w-xl">
            A personal streaming website. Metadata by{" "}
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-white"
            >
              TMDb
            </a>
            . Playback via the{" "}
            <a
              href="https://nxsha.space/embed"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-white"
            >
              Nxsha embed player
            </a>
            . {SITE_NAME} hosts no video files.
          </p>
          <p className="mt-2 text-zinc-500">Made by Burhanuddin Shah</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/movies/trending" data-tv-focus className="rounded hover:text-white">Trending</Link>
          <Link href="/movies/popular" data-tv-focus className="rounded hover:text-white">Popular</Link>
          <Link href="/anime" data-tv-focus className="rounded hover:text-white">Anime</Link>
          <Link href="/genres" data-tv-focus className="rounded hover:text-white">Genres</Link>
          <Link href="/watchlist" data-tv-focus className="rounded hover:text-white">My List</Link>
          <Link href="/continue-watching" data-tv-focus className="rounded hover:text-white">Continue</Link>
          <Link href="/recently-watched" data-tv-focus className="rounded hover:text-white">History</Link>
          <Link href="/search" data-tv-focus className="rounded hover:text-white">Search</Link>
        </nav>
      </div>
    </footer>
  );
}
