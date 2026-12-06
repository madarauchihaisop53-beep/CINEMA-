"use client";

/**
 * Player settings panel — exposes ONLY documented Nxsha options.
 * Docs: https://nxsha.space/embed
 */

import { PlayerSettings as Settings } from "@/lib/storage";
import { NXSHA_COLORS, NXSHA_SERVERS } from "@/lib/nxsha";
import { LANGUAGE_OPTIONS } from "@/lib/constants";
import { Select, Toggle } from "@/components/ui/Select";
import { PrivacyToggle } from "@/components/privacy/PrivacyToggle";

export function PlayerSettingsPanel({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <div className="flex flex-col gap-3 pb-8">
      <p className="eyebrow">Privacy</p>
      <PrivacyToggle compact />

      <p className="eyebrow mt-2">Playback</p>
      <Toggle
        label="Autoplay"
        description="Skip the initial Play click (browsers may still require muted)."
        checked={settings.autoplay}
        onChange={(v) => onChange({ autoplay: v })}
      />
      <Toggle
        label="Start muted"
        description="Best chance for autoplay; unmute with the player control."
        checked={settings.muted}
        onChange={(v) => onChange({ muted: v })}
      />
      <Toggle
        label="Fullscreen on first click"
        description="Requests fullscreen the first time you click inside the player."
        checked={settings.fullscreen}
        onChange={(v) => onChange({ fullscreen: v })}
      />
      <Toggle
        label="Autoplay next episode"
        description="Starts playback right after choosing Next Episode or an episode card."
        checked={settings.autoplayNext}
        onChange={(v) => onChange({ autoplayNext: v })}
      />

      <Select
        label="Subtitles (force track)"
        value={settings.sub}
        onChange={(v) => onChange({ sub: v })}
        options={LANGUAGE_OPTIONS.map((l) => ({
          value: l.code,
          label: l.code ? `${l.label} (${l.code})` : l.label,
        }))}
      />
      <Select
        label="Audio language"
        value={settings.lang}
        onChange={(v) => onChange({ lang: v })}
        options={LANGUAGE_OPTIONS.map((l) => ({
          value: l.code,
          label: l.code ? `${l.label} (${l.code})` : l.label,
        }))}
      />
      <Select
        label="Player color"
        value={settings.color}
        onChange={(v) => onChange({ color: v })}
        options={NXSHA_COLORS.map((c) => ({
          value: c,
          label: c.charAt(0).toUpperCase() + c.slice(1),
        }))}
      />

      <Select
        label="Server priority"
        value={settings.server}
        onChange={(v) => onChange({ server: v, oneServer: false })}
        options={[
          { value: "", label: "Auto (recommended)" },
          ...NXSHA_SERVERS.map((s) => ({ value: s, label: s })),
        ]}
      />
      <Toggle
        label="Force single server"
        description="Only use the chosen server — disables automatic fallback nodes."
        checked={settings.oneServer}
        onChange={(v) => onChange({ oneServer: v })}
      />

      <Toggle
        label="Hide download button"
        checked={settings.disableDlButton}
        onChange={(v) => onChange({ disableDlButton: v })}
      />
      <Toggle
        label="Hide app branding in player"
        checked={settings.disableAppAd}
        onChange={(v) => onChange({ disableAppAd: v })}
      />

      <button
        data-tv-focus
        onClick={() =>
          onChange({
            autoplay: false,
            muted: false,
            fullscreen: false,
            autoplayNext: true,
            sub: "",
            lang: "",
            color: "yellow",
            server: "",
            oneServer: false,
            disableDlButton: false,
            disableAppAd: false,
          })
        }
        className="mt-2 glass rounded-xl px-4 py-3 font-semibold text-zinc-200 hover:bg-white/10"
      >
        Reset to defaults
      </button>
    </div>
  );
}
