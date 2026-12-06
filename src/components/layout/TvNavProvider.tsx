"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useRemoteNav } from "@/hooks/useRemoteNav";
import { noteRouteChange } from "@/lib/back";

/** Installs global Smart TV remote / keyboard navigation for the whole app. */
export function TvNavProvider({ children }: { children: React.ReactNode }) {
  useRemoteNav(true);
  const pathname = usePathname();

  // Keep the in-app route stack in sync so Back/Escape is app-safe.
  useEffect(() => {
    noteRouteChange(pathname);
  }, [pathname]);

  return <>{children}</>;
}
