"use client";

/**
 * Privacy Shield — global provider.
 *
 * ON by default for every visitor (including first-time). The preference is
 * remembered in localStorage. When ON the protection engine is installed;
 * when OFF optional protections are fully removed. The Nxsha player iframe
 * is never touched.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  disablePrivacyShield,
  enablePrivacyShield,
  isPrivacyActive,
  onPrivacyEvent,
  type PrivacyEvent,
} from "@/lib/privacy";
import {
  getPrivacyShieldEnabled,
  setPrivacyShieldEnabled as persistPrivacyPref,
} from "@/lib/storage";
import type { UrlVerdict } from "@/lib/privacy-rules";

interface PrivacyContextValue {
  enabled: boolean;
  setEnabled: (value: boolean) => void;
  blockedCount: number;
}

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export function usePrivacy(): PrivacyContextValue {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error("usePrivacy must be used inside <PrivacyProvider>");
  return ctx;
}

interface DialogState {
  url: string;
  verdict: UrlVerdict;
  proceed: () => void;
}

export function PrivacyProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState(true); // ON by default
  const [blockedCount, setBlockedCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  }, []);

  // Install/uninstall the engine whenever the preference changes.
  useEffect(() => {
    const stored = getPrivacyShieldEnabled();
    setEnabledState(stored);
    if (stored && !isPrivacyActive()) enablePrivacyShield();
    if (!stored && isPrivacyActive()) disablePrivacyShield();
  }, []);

  const setEnabled = useCallback(
    (value: boolean) => {
      setEnabledState(value);
      persistPrivacyPref(value);
      if (value) {
        enablePrivacyShield();
        showToast("Privacy Shield is on");
      } else {
        disablePrivacyShield();
        showToast("Privacy Shield is off");
      }
    },
    [showToast],
  );

  // Surface engine events (throttled toasts; suspicious nav → dialog).
  useEffect(() => {
    let trackerToastAt = 0;
    return onPrivacyEvent((event: PrivacyEvent) => {
      switch (event.type) {
        case "tracker-blocked":
          setBlockedCount((c) => c + 1);
          if (Date.now() - trackerToastAt > 15_000) {
            trackerToastAt = Date.now();
            showToast("Privacy Shield blocked trackers on this page");
          }
          break;
        case "popup-blocked":
          showToast("Pop-up blocked by Privacy Shield");
          break;
        case "popup-suspicious":
          showToast("Suspicious pop-up blocked by Privacy Shield");
          break;
        case "link-suspicious":
          setDialog({ url: event.url, verdict: event.verdict, proceed: event.proceed });
          break;
      }
    });
  }, [showToast]);

  // Escape closes the dialog (Back-button friendly on TVs).
  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDialog(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  return (
    <PrivacyContext.Provider value={{ enabled, setEnabled, blockedCount }}>
      {children}

      {/* toast */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex justify-center px-4"
      >
        {toast && (
          <div className="glass rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-2xl">
            🛡️ {toast}
          </div>
        )}
      </div>

      {/* suspicious destination dialog */}
      {dialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Suspicious destination"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="glass w-full max-w-lg rounded-2xl p-6">
            <h2 className="text-display text-2xl text-white sm:text-3xl">
              Suspicious destination
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              Privacy Shield flagged this link as potentially unsafe
              {dialog.verdict.reasons.length > 0 && (
                <>
                  {" "}
                  (<span className="text-amber-300">{dialog.verdict.reasons.join(", ")}</span>)
                </>
              )}
              . Only continue if you trust it.
            </p>
            <p className="mt-3 break-all rounded-lg bg-black/40 p-3 text-xs text-zinc-400">
              {dialog.url}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                data-tv-focus
                autoFocus
                onClick={() => setDialog(null)}
                className="rounded-xl bg-white px-5 py-2.5 font-bold text-black hover:bg-zinc-200"
              >
                Stay on CINEMA+
              </button>
              <button
                data-tv-focus
                onClick={() => {
                  const { proceed } = dialog;
                  setDialog(null);
                  proceed();
                }}
                className="rounded-xl border border-red-400/40 bg-red-500/15 px-5 py-2.5 font-semibold text-red-200 hover:bg-red-500/25"
              >
                Continue anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </PrivacyContext.Provider>
  );
}
