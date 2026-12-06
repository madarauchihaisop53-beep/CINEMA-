"use client";

/** Remote-friendly native select. */
export function Select({
  label,
  value,
  onChange,
  options,
  className = "",
  id,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
  id?: string;
}) {
  const selectId = id ?? (label ? `sel-${label.replace(/\s+/g, "-").toLowerCase()}` : undefined);
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={selectId} className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
          {label}
        </label>
      )}
      <select
        id={selectId}
        data-tv-focus
        className="cine-select w-full rounded-xl border border-white/12 bg-panel-2 px-4 py-3 pr-10 text-base text-white"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Toggle switch (button-based, remote friendly). */
export function Toggle({
  label,
  checked,
  onChange,
  description,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}) {
  return (
    <button
      type="button"
      data-tv-focus
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/10 bg-panel-2 px-4 py-3 text-left hover:bg-white/5"
    >
      <span>
        <span className="block text-base font-medium text-white">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-zinc-400">{description}</span>}
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? "bg-accent" : "bg-white/15"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}
