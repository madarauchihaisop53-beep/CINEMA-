import { WatchShellHost } from "@/components/player/WatchSurface";

/**
 * Watch shell host — lives at the parameter-less /watch segment so it NEVER
 * remounts while the user stays on watch pages (episode changes, auto-next,
 * movie ↔ show). The per-episode pages push their data via WatchDataRegistrar.
 * See src/components/player/WatchSurface.tsx for why this matters (the live
 * Nxsha iframe + audio must survive page swaps).
 */
export default function WatchLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WatchShellHost />
      {children}
    </>
  );
}
