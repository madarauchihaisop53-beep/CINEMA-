"use client";

/**
 * Mobile bottom navigation — a small pill-shaped glassmorphism tab bar with the
 * full primary navigation (Home, Movies, TV Shows, Anime, Genres). Shown below
 * `lg`; hidden on the watch page (the player owns the screen).
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, type NavItem } from "@/lib/constants";
import { NavIcon } from "./NavIcons";

function isActive(pathname: string, item: NavItem): boolean {
  if (item.match) return item.match(pathname);
  return item.href === "/"
    ? pathname === "/"
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function MobileTabBar() {
  const pathname = usePathname();
  if (pathname.startsWith("/watch/")) return null;

  return (
    <nav
      aria-label="Primary mobile"
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-3 lg:hidden"
    >
      <div className="glass flex w-full max-w-md items-center justify-between gap-1 rounded-full px-2 py-1.5 shadow-[0_10px_36px_rgba(0,0,0,0.55)]">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tv-focus
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-full px-1 py-1.5 transition-colors ${
                active
                  ? "bg-white/14 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {item.icon && <NavIcon icon={item.icon} />}
              <span className="text-[10px] leading-none font-semibold tracking-wide">
                {item.label}
              </span>
              {active && (
                <span
                  aria-hidden
                  className="absolute bottom-0.5 h-[3px] w-4 rounded-full bg-accent"
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
