"use client";
import { useEffect } from "react";
import { pushPublicKey, savePushSubscription } from "./actions";

function urlB64ToUint8Array(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function subscribe() {
  const reg = await navigator.serviceWorker.register("/api/push/sw", { scope: "/" });
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const key = await pushPublicKey();
    if (!key) return;
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) });
  }
  await savePushSubscription(sub.toJSON());
}

/**
 * Alertes sur le téléphone, sans rien afficher (demande de Dario) : comme les autres applis, le téléphone demande
 * l'autorisation une seule fois, au premier toucher dans l'espace pro ; ensuite tout se fait en silence.
 */
export function PushToggle() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if (Notification.permission === "granted") { subscribe().catch(() => {}); return; }
    if (Notification.permission === "denied") return;
    // iPhone exige un geste de la personne pour demander : on attend son premier toucher
    const ask = () => {
      window.removeEventListener("pointerdown", ask);
      Notification.requestPermission().then((p) => { if (p === "granted") return subscribe(); }).catch(() => {});
    };
    window.addEventListener("pointerdown", ask, { once: true });
    return () => window.removeEventListener("pointerdown", ask);
  }, []);
  return null;
}
