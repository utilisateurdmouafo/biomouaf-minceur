"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";

type BipEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type W = Window & { __bmBip?: BipEvent | null };

const DISMISS_KEY = "bm-install-dismissed";
const INSTALLED_KEY = "bm-installed";
const REMIND_DAYS = 14;

// Chrome peut lancer l'événement très tôt : on le garde dès le chargement du module.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); (window as W).__bmBip = e as BipEvent; window.dispatchEvent(new Event("bm-bip")); });
  window.addEventListener("appinstalled", () => { try { localStorage.setItem(INSTALLED_KEY, "1"); } catch {} });
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function recentlyDismissed() {
  const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
  return at > 0 && Date.now() - at < REMIND_DAYS * 86400_000;
}

/** Invitation « Installer l'application », montrée aux personnes connectées qui ne l'ont pas encore installée. */
export function InstallPrompt() {
  const t = useTranslations("install");
  const [mode, setMode] = useState<"android" | "ios" | null>(null);

  useEffect(() => {
    try {
      // les robots de test ne voient l'invitation que si le test la demande
      if (navigator.webdriver && !localStorage.getItem("bm-install-test")) return;
      if (isStandalone() || localStorage.getItem(INSTALLED_KEY) || recentlyDismissed()) return;
    } catch { return; }
    if (isIos()) { const id = setTimeout(() => setMode("ios"), 1500); return () => clearTimeout(id); }
    const show = () => { if ((window as W).__bmBip) setMode("android"); };
    show();
    const hide = () => setMode(null);
    window.addEventListener("bm-bip", show);
    window.addEventListener("appinstalled", hide);
    return () => { window.removeEventListener("bm-bip", show); window.removeEventListener("appinstalled", hide); };
  }, []);

  if (!mode) return null;

  const later = () => { try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {} setMode(null); };
  const install = async () => {
    const e = (window as W).__bmBip;
    if (!e) return later();
    await e.prompt();
    const { outcome } = await e.userChoice;
    (window as W).__bmBip = null;
    if (outcome === "accepted") { try { localStorage.setItem(INSTALLED_KEY, "1"); } catch {} setMode(null); } else later();
  };

  // portail vers <body> : le flou de l'en-tête casserait le position: fixed
  return createPortal(
    <div role="dialog" aria-labelledby="install-title" data-testid="install-prompt" data-mode={mode}
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border border-black/10 bg-white p-4 shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/icon-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p id="install-title" className="font-bold text-primary">{t("title")}</p>
          <p className="mt-0.5 text-sm text-ink/75">{t("body")}</p>
          {mode === "ios" && (
            <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm" data-testid="install-ios-steps">
              <li>{t("iosStep1")}</li>
              <li>{t("iosStep2")}</li>
            </ol>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn-outline flex-1" onClick={later} data-testid="install-later">{t(mode === "ios" ? "ok" : "later")}</button>
        {mode === "android" && <button type="button" className="btn-primary flex-1" onClick={install} data-testid="install-yes">{t("install")}</button>}
      </div>
    </div>,
    document.body,
  );
}
