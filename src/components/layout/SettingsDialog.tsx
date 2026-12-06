"use client";

/**
 * Global settings dialog — Privacy Shield toggle, keyboard/remote reference,
 * and app info. TV-remote friendly: focus trap-ish (Escape closes), every
 * control is a real focusable element.
 */

import { useEffect } from "react";
import { PrivacyToggle } from "@/components/privacy/PrivacyToggle";
import { SITE_NAME } from "@/lib/constants";

const SHORTCUTS: { keys: string; description: string }[] = [
  { keys: "← ↑ → ↓", description: "Move focus (TV remote / keyboard)" },
  { keys: "Enter / OK", description: "Open the focused item" },
  { keys: "Esc / Back", description: "Close dialog, go back" },
  { keys: "/", description: "Open search" },
  { keys: "S", description: "Open settings" },
];

export function SettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-[85] flex items-start justify-center overflow-y-auto bg-black/70 p-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass w-full max-w-xl rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-display text-3xl text-white">Settings</h2>
          <button
            data-tv-focus
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-200 hover:bg-white/15"
          >
            ✕ Close
          </button>
        </div>

        <section className="mt-5">
          <h3 className="text-xs font-bold tracking-[0.18em] text-zinc-400 uppercase">
            Privacy
          </h3>
          <div className="mt-2">
            <PrivacyToggle />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            Enabled by default for every visitor. Protections apply to CINEMA+ pages only —
            the video player and its advertising are never modified or blocked.
          </p>
        </section>

        <section className="mt-6">
          <h3 className="text-xs font-bold tracking-[0.18em] text-zinc-400 uppercase">
            Remote & keyboard
          </h3>
          <ul className="mt-2 divide-y divide-white/5 rounded-2xl border border-white/10 bg-white/[0.03]">
            {SHORTCUTS.map((s) => (
              <li key={s.keys} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <span className="text-sm text-zinc-300">{s.description}</span>
                <kbd className="rounded-md border border-white/15 bg-black/40 px-2 py-1 text-xs font-semibold text-amber-300">
                  {s.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <h3 className="text-xs font-bold tracking-[0.18em] text-zinc-400 uppercase">About</h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            {SITE_NAME} is a personal streaming interface. Metadata by TMDb; playback via the
            Nxsha embedded player. Your library and settings are stored only on this device.
          </p>
        </section>
      </div>
    </div>
  );
}
