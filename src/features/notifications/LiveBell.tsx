"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/browser";
import { useLiveInserts } from "@/lib/supabase/live";
import { notificationText } from "./text";

const POLL_MS = 15_000; // secours si le temps réel coupe

/** Petit carillon (deux notes) joué sans fichier son. Les navigateurs ne le jouent qu'après un premier clic sur la page. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320, 880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.17);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch {
    /* pas de son possible : l'alerte visuelle suffit */
  }
}

type Alert = { id: string; text: string; href: string };

/**
 * Cloche vivante : prévenue à la seconde (temps réel), avec une vérification toutes les 15 s en secours. Si oui : carillon, vibration, cloche qui clignote,
 * pop-up au milieu de l'écran (« OK » pour continuer, la notification reste dans la cloche), titre de l'onglet qui clignote, et la page se met à jour.
 */
export function LiveBell({ initial, label, role, userId }: { initial: number; label: string; role: string; userId: string | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [unread, setUnread] = useState(initial);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const last = useRef(initial);
  const okRef = useRef<HTMLButtonElement>(null);
  // La pop-up prend le focus : « OK » d'un coup de pouce ou avec Entrée
  useEffect(() => { if (alerts.length > 0) okRef.current?.focus(); }, [alerts.length]);

  useEffect(() => { setUnread(initial); last.current = initial; }, [initial]);

  const check = useCallback(async () => {
    const supabase = createClient();
    const { data: n } = await supabase.rpc("unread_notifications_count");
    if (typeof n !== "number") return;
    setUnread(n);
    if (n > last.current) {
      const { data } = await supabase.from("notifications").select("id, kind, payload")
        .is("read_at", null).order("created_at", { ascending: false }).limit(Math.min(n - last.current, 3));
      const fresh = (data ?? []).map((row) => ({ id: row.id as string, ...notificationText(row as never, t as never, locale, role) }));
      setAlerts((a) => [...fresh, ...a].slice(0, 3));
      chime();
      navigator.vibrate?.([200, 100, 200]);
      router.refresh();
    }
    last.current = n;
  }, [locale, role, router, t]);

  useLiveInserts("notifications", userId ? `user_id=eq.${userId}` : null, check);

  useEffect(() => {
    const id = setInterval(check, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [check]);

  // Titre de l'onglet qui clignote tant qu'une alerte est affichée
  useEffect(() => {
    if (alerts.length === 0) return;
    const base = document.title.replace(/^🔔 \(\d+\) /, "");
    let on = false;
    const id = setInterval(() => { on = !on; document.title = on ? `🔔 (${alerts.length}) ${base}` : base; }, 1000);
    return () => { clearInterval(id); document.title = base; };
  }, [alerts.length]);

  return (
    <>
      <Link href="/notifications" className={`relative inline-flex size-10 items-center justify-center rounded-full hover:bg-black/5 ${unread > 0 ? "text-accent" : ""}`} aria-label={label} data-testid="bell">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={alerts.length > 0 ? "bell-ring" : ""}>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="badge-blink absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-white" data-testid="bell-count">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
      {alerts.length > 0 && createPortal( // hors de l'en-tête (son flou casserait le centrage)
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]" data-testid="live-alerts-backdrop">
          <div role="alertdialog" aria-modal="true" aria-labelledby="live-alerts-title" data-testid="live-alerts"
            className="alert-pop w-full max-w-sm space-y-4 rounded-3xl border-2 border-accent bg-white p-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
            <span className="bell-ring mx-auto flex size-16 items-center justify-center rounded-full bg-accent/10 text-4xl" aria-hidden>🔔</span>
            <h2 id="live-alerts-title" className="font-serif text-2xl leading-tight text-ink">{t(alerts.length > 1 ? "notifications.popupTitleMany" : "notifications.popupTitle", { n: alerts.length })}</h2>
            <ul className="space-y-2 text-left">
              {alerts.map((a) => (
                <li key={a.id} className="flex items-center gap-2 rounded-2xl bg-accent/5 p-3">
                  <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-ink">{a.text}</p>
                  <Link href={a.href} onClick={() => setAlerts([])} className="btn min-h-10 shrink-0 border border-primary/30 bg-white px-3 text-sm text-primary-dark" data-testid="live-alert-open">
                    {t("notifications.open")}
                  </Link>
                </li>
              ))}
            </ul>
            <button type="button" ref={okRef} onClick={() => setAlerts([])} className="btn-primary min-h-12 w-full text-base" data-testid="live-alerts-ok">
              {t("notifications.ok")}
            </button>
            <p className="text-xs text-ink/60">{t("notifications.popupHint")}</p>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
