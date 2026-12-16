import type { ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import WeightChartClient from "@/features/poids/WeightChartClient";
import { showExamples } from "./queries";

export type ExampleKind =
  | "shopOrders" | "deliveries" | "agenda" | "clients" | "quoteRequests"
  | "clientOrders" | "clientAppointments" | "weight" | "messages" | "notifications";

const DAY = 86400_000;

/** Données d'exemple non cliquables, affichées seulement quand une liste est vide et que l'interrupteur est activé. */
export async function Examples({ kind, fallback }: { kind: ExampleKind; fallback: ReactNode }) {
  if (!(await showExamples())) return <>{fallback}</>;
  const t = await getTranslations("examples");
  const to = await getTranslations("orders");
  const format = await getFormatter();
  const now = Date.now();
  const when = (days: number, hour: number) => {
    const d = new Date(now + days * DAY);
    if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); // pas d'exemple le dimanche (fermé)
    d.setUTCHours(hour - 1, 0, 0, 0); // heure de Douala (UTC+1)
    return format.dateTime(d, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  };
  const date = (days: number) => format.dateTime(new Date(now + days * DAY), { dateStyle: "short" });
  const card = "card space-y-0.5 p-3 text-sm";
  const sub = "block text-xs text-ink/70";

  let body: ReactNode;
  switch (kind) {
    case "shopOrders":
    case "clientOrders": {
      const rows = [
        { n: "E1", status: "paiement_a_verifier", mode: "livraison", total: 18500, items: 2, ago: 0 },
        { n: "E2", status: "attribuee", mode: "livraison", total: 12000, items: 1, ago: 1 },
        { n: "E3", status: "pret_a_retirer", mode: "retrait", total: 25500, items: 3, ago: 2 },
      ];
      body = rows.map((o, i) => (
        <li key={o.n} className={`${card} flex items-center justify-between gap-2`}>
          <span className="min-w-0">
            <span className="block font-semibold">{to("title", { number: o.n })}{kind === "shopOrders" ? ` · ${t("client", { n: i + 1 })}` : ""}</span>
            <span className={sub}>{to(`status.${o.status}`)} · {o.mode === "livraison" ? to("delivery") : to("pickup")} · {t("items", { n: o.items })}</span>
            <span className={sub}>{date(-o.ago)}</span>
          </span>
          <span className="shrink-0 font-bold text-accent">{formatFcfa(o.total)}</span>
        </li>
      ));
      break;
    }
    case "deliveries":
      body = [1, 2].map((n) => (
        <li key={n} className={card}>
          <span className="block font-semibold">{to("title", { number: `E${n + 1}` })} · {t("client", { n })}</span>
          <span className={sub}>{t(n === 1 ? "quarter1" : "quarter2")}</span>
          <span className={sub}>{t("phone")} : {formatPhone("+237690000000")}</span>
          <span className={sub}>{to(`status.${n === 1 ? "attribuee" : "en_route"}`)}</span>
        </li>
      ));
      break;
    case "agenda":
    case "clientAppointments":
      body = [
        { d: 1, h: 9, type: "bilan", mode: "inShop" },
        { d: 2, h: 11, type: "suivi", mode: "visio" },
        { d: 4, h: 15, type: "suivi", mode: "inShop" },
      ].map((a, i) => (
        <li key={i} className={card}>
          <span className="block font-semibold capitalize">{when(a.d, a.h)}</span>
          <span className={sub}>{t(a.type)} · {t(a.mode)}{kind === "agenda" ? ` · ${t("client", { n: i + 1 })}` : ""}</span>
        </li>
      ));
      break;
    case "clients":
      body = [1, 2, 3].map((n) => (
        <li key={n} className={card}>
          <span className="block font-semibold">{t("client", { n })}</span>
          <span className={sub}>{t("lastVisit", { date: date(-7 * n) })}</span>
        </li>
      ));
      break;
    case "quoteRequests":
      body = [
        { kind: "programme", details: "quoteDetails1" },
        { kind: "gros", details: "quoteDetails2" },
      ].map((q, i) => (
        <li key={i} className={card}>
          <span className="block font-semibold">{t(q.kind)} · {t("client", { n: i + 1 })}</span>
          <span className="block text-ink/80">{t(q.details)}</span>
          <span className={sub}>{date(-i)}</span>
        </li>
      ));
      break;
    case "weight": {
      const kgs = [72.0, 72.4, 71.8, 72.1, 71.9];
      const points = kgs.map((kg, i) => ({ date: new Date(now - (kgs.length - 1 - i) * 7 * DAY).toISOString().slice(0, 10), kg, source: "client" as const }));
      body = (
        <li className="space-y-2">
          <WeightChartClient points={points} />
          <p className="text-xs text-ink/70">{t("weightNote")}</p>
        </li>
      );
      break;
    }
    case "messages":
      body = (["msg1", "msg2", "msg3"] as const).map((m, i) => (
        <li key={m} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${i === 1 ? "bg-white ring-1 ring-black/10" : "ml-auto bg-primary/10"}`}>
          <span className="block text-[11px] font-semibold text-ink/60">{i === 1 ? t("dietitian") : t("client", { n: 1 })}</span>
          {t(m)}
        </li>
      ));
      break;
    case "notifications":
      body = (["notif1", "notif2", "notif3"] as const).map((m, i) => (
        <li key={m} className={card}>
          <span className="block">{t(m)}</span>
          <span className={sub}>{date(-i)}</span>
        </li>
      ));
      break;
  }

  return (
    <div className="relative space-y-2 rounded-2xl border-2 border-dashed border-gold/60 p-2 pt-7" data-testid="examples" data-kind={kind}>
      <span className="absolute left-2 top-1.5 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-gold-ink">{t("ribbon")}</span>
      <ul className="pointer-events-none space-y-2 select-none" aria-label={t("ribbon")}>{body}</ul>
      <p className="px-1 text-[11px] text-ink/60">{t("note")}</p>
    </div>
  );
}
