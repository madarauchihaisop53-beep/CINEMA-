"use client";

/**
 * CINEMA+ glassmorphism navigation bar.
 * - Translucent glass surface with backdrop blur, subtle borders and shadows
 * - Primary nav: Home, Movies, TV Shows, Anime, Genres (icons + labels)
 * - Right cluster: Search pill, My List / Continue / History, Settings
 * - Clear active-page indicator (gold underline + glass highlight)
 * - Keyboard + TV remote friendly (every item is a [data-tv-focus] link/button)
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LIBRARY_NAV_ITEMS, NAV_ITEMS, type NavItem } from "@/lib/constants";
import { SettingsDialog } from "./SettingsDialog";

/* --------------------------------- icons --------------------------------- */

function NavIcon({ icon }: { icon: NonNullable<NavItem["icon"]> }) {
  const cls = "size-[18px] lg:size-5";
  switch (icon) {
    case "home":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9 21v-6h6v6" />
        </svg>
      );
    case "film":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={cls}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
        </svg>
      );
    case "tv":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <rect x="2.5" y="6.5" width="19" height="13" rx="2.5" /><path d="m8 2.5 4 4 4-4" />
        </svg>
      );
    case "anime":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <path d="M12 2.5c2 3.5 6.5 4.8 6.5 10a6.5 6.5 0 1 1-13 0c0-5.2 4.5-6.5 6.5-10Z" /><path d="M9.5 14.5c.8 1.2 2 1.8 3.5 1.2" />
        </svg>
      );
    case "grid":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={cls}>
          <rect x="3" y="3" width="7.5" height="7.5" rx="1.8" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8" />
        </svg>
      );
  }
}

function SearchIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="size-[18px] lg:size-5">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" />
    </svg>
  );
}

function LibraryIcon({ href }: { href: string }) {
  const cls = "size-[18px]";
  if (href === "/watchlist")
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls}>
        <path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.2L5 21V4.5a1 1 0 0 1 1-1Z" />
      </svg>
    );
  if (href === "/continue-watching")
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls}>
        <circle cx="12" cy="12" r="9" /><path d="m10 8.5 6 3.5-6 3.5v-7Z" />
      </svg>
    );
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={cls}>
      <circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] lg:size-5">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.06-.4.1-.8.1-1.2Z" />
    </svg>
  );
}

/* -------------------------------- helpers -------------------------------- */

function isActive(pathname: string, item: NavItem): boolean {
  if (item.match) return item.match(pathname);
  return item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function isTypingTarget(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/* --------------------------------- header --------------------------------- */

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isWatch = pathname.startsWith("/watch/");

  // Global shortcuts: "/" opens search, "S" opens settings (never while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget()) return;
      if (e.key === "/") {
        e.preventDefault();
        router.push("/search");
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        setSettingsOpen((v) => !v);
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

        {/* primary nav */}
        <nav
          aria-label="Primary"
          className="no-scrollbar -mx-1 flex flex-1 items-center gap-1 overflow-x-auto px-1"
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
          {/* library items as text chips on small screens (icons appear on sm+) */}
          {LIBRARY_NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tv-focus
                className={`${navChip(item, active)} md:hidden`}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* right cluster */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/search"
            data-tv-focus
            aria-label="Search movies and TV shows"
            title="Search"
            className={`flex items-center gap-2 rounded-full border px-3 py-2 text-[15px] font-semibold whitespace-nowrap transition-colors lg:px-4 lg:text-base ${
              isActive(pathname, { href: "/search", label: "Search" })
                ? "border-white bg-white text-black"
                : "border-white/20 bg-white/8 text-white hover:bg-white/16"
            }`}
          >
            <SearchIcon />
            <span>Search</span>
          </Link>

          {/* library icon links (hidden while the text chips show on mobile) */}
          {LIBRARY_NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tv-focus
                title={item.label}
                aria-label={item.label}
                className={`hidden items-center gap-2 rounded-full border px-2.5 py-2 text-sm font-semibold transition-colors md:flex lg:px-3.5 ${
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

          <button
            data-tv-focus
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            aria-label="Settings"
            className="flex items-center gap-2 rounded-full border border-white/20 bg-white/8 px-2.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/16 lg:px-3.5"
          >
            <GearIcon />
            <span className="hidden xl:inline">Settings</span>
          </button>
        </div>
      </div>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}
