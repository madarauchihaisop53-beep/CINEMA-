"use client";

/**
 * CINEMA+ glassmorphism navigation bar.
 * - Desktop / TV (lg+): translucent glass bar — logo, Search beside it, primary
 *   nav (Home, Movies, TV Shows, Anime, Genres) with icons + gold active
 *   indicator, then My List / Continue / History.
 * - Mobile / tablet (<lg): this bar keeps only the logo + Search pill; the full
 *   navigation lives in the pill-shaped glass tab bar at the bottom
 *   (see MobileTabBar).
 * - Keyboard + TV remote friendly (every item is a [data-tv-focus] link).
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LIBRARY_NAV_ITEMS, NAV_ITEMS, type NavItem } from "@/lib/constants";
import { LibraryIcon, NavIcon, SearchIcon } from "./NavIcons";

function isActive(pathname: string, item: NavItem): boolean {
  if (item.match) return item.match(pathname);
  return item.href === "/"
    ? pathname === "/"
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function isTypingTarget(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const isWatch = pathname.startsWith("/watch/");

  // Global shortcut: "/" opens search (never while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget()) return;
      if (e.key === "/") {
        e.preventDefault();
        router.push("/search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  // The watch page owns the whole screen (player + its own controls).
  if (isWatch) return null;

  const navChip = (item: NavItem, active: boolean) =>
    `group relative flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-[15px] font-semibold whitespace-nowrap transition-all duration-200 lg:px-4 lg:text-base ${
      active
        ? "bg-white/15 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]"
        : "text-zinc-300 hover:bg-white/8 hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 px-2 pt-2 sm:px-3 sm:pt-3">
      <div className="glass mx-auto flex w-full max-w-[1800px] items-center gap-2 rounded-2xl px-3 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.45)] sm:gap-3 sm:px-4">
        {/* brand */}
        <Link
          href="/"
          data-tv-focus
          className="shrink-0 rounded-lg px-1.5 py-1 text-display text-[26px] leading-none tracking-wide text-white sm:text-3xl"
        >
          CINEMA<span className="brand-gradient">+</span>
        </Link>

        {/* search — beside the logo, always visible */}
        <Link
          href="/search"
          data-tv-focus
          aria-label="Search movies and TV shows"
          title="Search"
          className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[15px] font-semibold whitespace-nowrap transition-colors lg:px-4 lg:text-base ${
            isActive(pathname, { href: "/search", label: "Search" })
              ? "border-white bg-white text-black"
              : "border-white/20 bg-white/8 text-white hover:bg-white/16"
          }`}
        >
          <SearchIcon />
          <span>Search</span>
        </Link>

        {/* primary nav — desktop & TV only (mobile uses the bottom tab bar) */}
        <nav
          aria-label="Primary"
          className="no-scrollbar -mx-1 hidden flex-1 items-center gap-1 overflow-x-auto px-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link key={item.href} href={item.href} data-tv-focus className={navChip(item, active)}>
                {item.icon && <NavIcon icon={item.icon} />}
                <span>{item.label}</span>
                {active && (
                  <span aria-hidden className="absolute inset-x-4 bottom-0.5 h-[3px] rounded-full bg-accent" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* library icon links — desktop & TV */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0 lg:gap-2">
          {LIBRARY_NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tv-focus
                title={item.label}
                aria-label={item.label}
                className={`hidden items-center gap-2 rounded-full border px-2.5 py-2 text-sm font-semibold transition-colors lg:flex lg:px-3.5 ${
                  active
                    ? "border-white/25 bg-white/15 text-white"
                    : "border-transparent text-zinc-300 hover:bg-white/8 hover:text-white"
                }`}
              >
                <LibraryIcon href={item.href} />
                <span className="hidden xl:inline">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
