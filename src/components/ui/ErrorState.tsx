"use client";

import { LinkButton } from "./Button";

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  retryHref,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryHref?: string;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-panel/80 px-8 py-12 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15 text-3xl">
        ⚠️
      </div>
      <h2 className="text-display text-3xl text-white">{title}</h2>
      {message && <p className="mt-3 text-zinc-300">{message}</p>}
      <div className="mt-6 flex justify-center gap-3">
        {onRetry && (
          <Button onClick={onRetry}>Try again</Button>
        )}
        {retryHref && <LinkButton href={retryHref}>Go back</LinkButton>}
      </div>
    </div>
  );
}

function Button({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      data-tv-focus
      onClick={onClick}
      className="rounded-xl bg-accent px-6 py-3 font-bold text-accent-ink hover:bg-[#ffd479]"
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  message,
  ctaHref,
  ctaLabel,
}: {
  title: string;
  message: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-panel/60 px-8 py-14 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-3xl">
        🎬
      </div>
      <h2 className="text-display text-3xl text-white">{title}</h2>
      <p className="mt-3 text-zinc-300">{message}</p>
      {ctaHref && ctaLabel && (
        <div className="mt-6">
          <LinkButton href={ctaHref}>{ctaLabel}</LinkButton>
        </div>
      )}
    </div>
  );
}
