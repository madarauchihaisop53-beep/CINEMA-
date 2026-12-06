"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/constants";

export function Header() {
  const pathname = usePathname();
  const isWatch = pathname.startsWith("/watch/");

  // The watch page owns the whole screen (player + its own controls).
  if (isWatch) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-gradient-to-b from-black/95 via-black/80 to-black/40 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1800px] items-center gap-3 px-4 py-3 sm:gap-6 sm:px-6 lg:px-10">
        <Link
          href="/"
          data-tv-focus
          className="shrink-0 rounded-lg px-2 py-1 text-display text-3xl leading-none tracking-wide text-white sm:text-4xl"
        >
          CINEMA<span className="brand-gradient">+</span>
        </Link>

        <nav
          aria-label="Primary"
          className="no-scrollbar -mx-1 flex flex-1 items-center gap-1 overflow-x-auto px-1 sm:gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tv-focus
                className={`shrink-0 rounded-lg px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap transition-colors sm:px-4 sm:text-base ${
                  active
                    ? "bg-white text-black"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
