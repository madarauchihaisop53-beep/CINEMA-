"use client";

import { useRemoteNav } from "@/hooks/useRemoteNav";

/** Installs global Smart TV remote / keyboard navigation for the whole app. */
export function TvNavProvider({ children }: { children: React.ReactNode }) {
  useRemoteNav(true);
  return <>{children}</>;
}
