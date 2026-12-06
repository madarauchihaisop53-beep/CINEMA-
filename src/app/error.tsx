"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui/ErrorState";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("CINEMA+ error:", error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 py-20 sm:px-6 lg:px-10">
      <ErrorState
        title="Something went wrong"
        message={
          error?.message?.includes("TMDb") || error?.message?.includes("Tmdb")
            ? error.message
            : "An unexpected error occurred. It may be a temporary network or API issue."
        }
        onRetry={reset}
        retryHref="/"
      />
    </div>
  );
}
