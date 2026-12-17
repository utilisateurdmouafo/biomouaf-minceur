"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const KEY = "bm-vid";
const HEARTBEAT_MS = 60_000;

/** Numéro d'appareil anonyme (aucune donnée personnelle), gardé dans le navigateur. */
function visitorId(): string | null {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function ping(page: boolean) {
  const id = visitorId();
  if (!id) return;
  // Directement vers Supabase : le serveur du site n'est pas sollicité.
  createClient().rpc("ping_visite", { p_visitor: id, p_page: page }).then(() => {}, () => {});
}

/**
 * Compteur de visites très léger : un signal à chaque page ouverte, puis un « toujours là »
 * par minute tant que l'onglet est affiché (pour « en ligne maintenant »). Rien à l'écran.
 */
export function VisitPing() {
  const pathname = usePathname();

  useEffect(() => {
    // Les robots de test ne comptent pas (sauf demande explicite d'un test)
    if (navigator.webdriver && !localStorage.getItem("bm-trafic-test")) return;
    ping(true);
  }, [pathname]);

  useEffect(() => {
    if (navigator.webdriver && !localStorage.getItem("bm-trafic-test")) return;
    const beat = () => { if (document.visibilityState === "visible") ping(false); };
    const id = setInterval(beat, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", beat);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", beat); };
  }, []);

  return null;
}
