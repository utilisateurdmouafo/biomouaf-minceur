"use client";
import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { pushPublicKey, removePushSubscription, savePushSubscription, sendTestPush } from "./actions";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function urlB64ToUint8Array(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

async function registration() {
  return navigator.serviceWorker.register("/api/push/sw", { scope: "/" });
}

/** « Recevoir les alertes sur ce téléphone » : commande payée (équipe) et livraison confiée (livreur). */
export function PushToggle() {
  const t = useTranslations("push");
  const [state, setState] = useState<State>("loading");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return setState(isIos() && !standalone() ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await registration();
      const sub = await reg.pushManager.getSubscription();
      setState(sub && Notification.permission === "granted" ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const enable = () => start(async () => {
    setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const key = await pushPublicKey();
      if (!key) { setMsg(t("error")); return; }
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) });
      const r = await savePushSubscription(sub.toJSON());
      if (!r.ok) { setMsg(t("error")); return; }
      setState("on");
      await sendTestPush();
    } catch { setMsg(t("error")); }
  });

  const disable = () => start(async () => {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await removePushSubscription(sub.endpoint); await sub.unsubscribe(); }
    setState("off");
  });

  const test = () => start(async () => { const r = await sendTestPush(); setMsg(r.sent ? t("testSent") : t("error")); });

  if (state === "loading" || state === "unsupported") return null;
  return (
    <section className="card space-y-2 p-4" data-testid="push-toggle" data-state={state}>
      <p className="font-semibold">🔔 {t("title")}</p>
      <p className="text-sm text-ink/75">{t(state === "on" ? "onHelp" : state === "denied" ? "denied" : state === "ios-install" ? "iosInstall" : "help")}</p>
      {msg && <p role="status" className="text-sm text-primary">{msg}</p>}
      {state === "off" && <button className="btn-primary w-full sm:w-auto" disabled={pending} aria-busy={pending} onClick={enable} data-testid="push-enable">{t("enable")}</button>}
      {state === "on" && (
        <div className="flex flex-wrap gap-2">
          <button className="btn-outline flex-1 sm:flex-none" disabled={pending} aria-busy={pending} onClick={test} data-testid="push-test">{t("test")}</button>
          <button className="btn flex-1 text-sm text-ink/60 underline sm:flex-none" disabled={pending} onClick={disable} data-testid="push-disable">{t("disable")}</button>
        </div>
      )}
    </section>
  );
}
