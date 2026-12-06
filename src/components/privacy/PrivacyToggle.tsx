"use client";

import { usePrivacy } from "./PrivacyProvider";

/**
 * Privacy Shield ON/OFF switch. Used in the global Settings dialog and the
 * player settings panel. Keyboard + TV remote friendly (real button).
 */
export function PrivacyToggle({ compact = false }: { compact?: boolean }) {
  const { enabled, setEnabled, blockedCount } = usePrivacy();

  return (
    <div
      className={`flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <div>
        <p className="flex items-center gap-2 font-semibold text-white">
          <span aria-hidden>🛡️</span> Privacy Shield
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
              enabled ? "bg-emerald-400/15 text-emerald-300" : "bg-white/10 text-zinc-400"
            }`}
          >
            {enabled ? "On" : "Off"}
          </span>
        </p>
        {!compact && (
          <p className="mt-1 text-sm text-zinc-400">
            Blocks third-party trackers, unwanted pop-ups and suspicious links. Playback is
            never affected. {blockedCount > 0 && `(${blockedCount} blocked this visit)`}
          </p>
        )}
      </div>
      <button
        data-tv-focus
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle Privacy Shield"
        onClick={() => setEnabled(!enabled)}
        className={`relative h-9 w-16 shrink-0 rounded-full border transition-colors ${
          enabled
            ? "border-emerald-300/50 bg-emerald-400/80"
            : "border-white/20 bg-white/10"
        }`}
      >
        <span
          className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow-md transition-all ${
            enabled ? "left-8" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}
