import Link from "next/link";

/** Big page header used by grid/list pages. */
export function PageHeader({
  title,
  subtitle,
  backHref,
  backLabel,
  children,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pt-8 pb-6 sm:px-6 lg:px-10 lg:pt-12">
      {backHref && (
        <Link
          href={backHref}
          data-tv-focus
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/12 hover:text-white"
        >
          ← {backLabel ?? "Back"}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-4xl text-white sm:text-6xl">{title}</h1>
          {subtitle && <p className="mt-2.5 max-w-2xl text-zinc-400 leading-relaxed">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
