"use client";

import Link from "next/link";
import { useRef } from "react";
import { PosterCard, PosterCardItem } from "./PosterCard";

/**
 * Horizontally scrolling poster row with remote-friendly arrow buttons.
 * Works with TV remotes (focusable cards + chevrons) and touch/mouse.
 */
export function MediaRow({
  title,
  items,
  seeAllHref,
  cardHref,
}: {
  title: string;
  items: PosterCardItem[];
  seeAllHref?: string;
  cardHref?: (item: PosterCardItem) => string;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.85), behavior: "smooth" });
  };

  if (items.length === 0) return null;

  return (
    <section className="relative">
      <div className="mb-3 flex items-end justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <h2 className="text-display text-2xl text-white sm:text-3xl">{title}</h2>
        <div className="flex items-center gap-2">
          {seeAllHref && (
            <Link
              href={seeAllHref}
              data-tv-focus
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              See all →
            </Link>
          )}
          <button
            data-tv-focus
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollBy(-1)}
            className="hidden h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex"
          >
            ◀
          </button>
          <button
            data-tv-focus
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollBy(1)}
            className="hidden h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex"
          >
            ▶
          </button>
        </div>
      </div>

      <div
        ref={scroller}
        className="row-scroller no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:gap-4 sm:px-6 lg:px-10"
      >
        {items.map((item, i) => (
          <div
            key={`${item.mediaType}-${item.id}-${i}`}
            className="w-[140px] shrink-0 snap-start sm:w-[165px] lg:w-[190px]"
          >
            <PosterCard item={cardHref ? { ...item, href: cardHref(item) } : item} />
          </div>
        ))}
        {/* end spacer so last card can scroll to center on TVs */}
        <div className="w-2 shrink-0" aria-hidden />
      </div>
    </section>
  );
}
