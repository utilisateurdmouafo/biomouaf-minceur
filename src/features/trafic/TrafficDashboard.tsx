"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/browser";
import type { ChartRow } from "./TrafficChart";

const TrafficChart = dynamic(() => import("./TrafficChart"), { ssr: false, loading: () => <div className="h-64" /> });

type Point = { k: string | number; visitors: number; connected: number; pages: number };
export type Stats = { today: string; days: Point[]; months: Point[]; years: Point[] };
export type Online = { online: number; online_connected: number };

const ONLINE_MS = 30_000;
const STATS_MS = 5 * 60_000;
type Period = "day" | "month" | "year";

/**
 * Tableau du trafic pour le gérant. Les chiffres viennent directement de Supabase depuis le navigateur
 * (le serveur du site n'est pas sollicité) : « en ligne » toutes les 30 s, le reste toutes les 5 min,
 * seulement quand l'onglet est affiché.
 */
export function TrafficDashboard({ initialStats, initialOnline }: { initialStats: Stats | null; initialOnline: Online | null }) {
  const t = useTranslations("traffic");
  const format = useFormatter();
  const [stats, setStats] = useState(initialStats);
  const [online, setOnline] = useState(initialOnline);
  const [failed, setFailed] = useState(!initialStats);
  const [period, setPeriod] = useState<Period>("day");

  const loadOnline = useCallback(async () => {
    const { data } = await createClient().rpc("trafic_en_ligne");
    if (data) setOnline(data as Online);
  }, []);
  const loadStats = useCallback(async () => {
    const { data, error } = await createClient().rpc("trafic_stats");
    if (data) { setStats(data as Stats); setFailed(false); } else if (error) setFailed(true);
  }, []);

  useEffect(() => {
    const visible = () => document.visibilityState === "visible";
    const a = setInterval(() => { if (visible()) loadOnline(); }, ONLINE_MS);
    const b = setInterval(() => { if (visible()) loadStats(); }, STATS_MS);
    const back = () => { if (visible()) { loadOnline(); loadStats(); } };
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(a); clearInterval(b); document.removeEventListener("visibilitychange", back); };
  }, [loadOnline, loadStats]);

  if (!stats) {
    return (
      <div className="card space-y-2 p-4 text-sm">
        <p>{failed ? t("error") : t("loading")}</p>
        <button type="button" className="btn-outline press" onClick={loadStats}>{t("retry")}</button>
      </div>
    );
  }

  const n = (v: number) => format.number(v);
  const today = stats.days[stats.days.length - 1] ?? { visitors: 0, connected: 0, pages: 0 };
  const month = stats.months[stats.months.length - 1] ?? { visitors: 0, connected: 0, pages: 0 };
  const thisYear = Number(stats.today.slice(0, 4));
  const yearsList: Point[] = stats.years.some((y) => Number(y.k) === thisYear)
    ? stats.years
    : [...stats.years, { k: thisYear, visitors: 0, connected: 0, pages: 0 }];
  const year = yearsList.find((y) => Number(y.k) === thisYear)!;

  const date = (k: string | number) => new Date(`${k}T12:00:00Z`);
  const series: Record<Period, { rows: Point[]; label: (p: Point) => string; long: (p: Point) => string; caption: string }> = {
    day: { rows: stats.days, caption: t("last30"),
      label: (p) => format.dateTime(date(p.k), { day: "numeric", month: "short" }),
      long: (p) => format.dateTime(date(p.k), { weekday: "short", day: "numeric", month: "short" }) },
    month: { rows: stats.months, caption: t("last12"),
      label: (p) => format.dateTime(date(p.k), { month: "short" }),
      long: (p) => format.dateTime(date(p.k), { month: "long", year: "numeric" }) },
    year: { rows: yearsList, caption: t("allYears"), label: (p) => String(p.k), long: (p) => String(p.k) },
  };
  const s = series[period];
  const rows: ChartRow[] = s.rows.map((p) => ({ label: s.label(p), visitors: p.visitors, connected: p.connected }));
  const tableRows = [...s.rows].reverse();

  return (
    <div className="space-y-4">
      <section className="card flex items-center gap-4 p-4" data-testid="traffic-online" aria-live="polite">
        <span className="relative flex size-4 shrink-0" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-4 rounded-full bg-primary" />
        </span>
        <div>
          <p className="text-sm text-ink/70">{t("online")}</p>
          <p className="text-3xl font-bold text-primary" data-testid="traffic-online-count">{n(online?.online ?? 0)}</p>
          <p className="text-xs text-ink/60">{t("onlineConnected", { n: online?.online_connected ?? 0 })} · {t("refresh")}</p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile title={t("today")} value={n(today.visitors)} sub={`${t("connected")} : ${n(today.connected)}`} testId="traffic-today" />
        <Tile title={format.dateTime(date(stats.months[stats.months.length - 1]?.k ?? stats.today), { month: "long" })} value={n(month.visitors)} sub={`${t("connected")} : ${n(month.connected)}`} />
        <Tile title={String(thisYear)} value={n(year.visitors)} sub={`${t("connected")} : ${n(year.connected)}`} />
        <Tile title={t("pagesToday")} value={n(today.pages)} sub={t("thisMonth", { n: n(month.pages) })} />
      </section>

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2" role="tablist">
          {(["day", "month", "year"] as Period[]).map((p) => (
            <button key={p} type="button" role="tab" aria-selected={period === p} onClick={() => setPeriod(p)}
              className={`press rounded-full px-3 py-1.5 text-sm ${period === p ? "bg-primary text-white" : "bg-black/5"}`}
              data-testid={`traffic-tab-${p}`}>
              {t(p === "day" ? "byDay" : p === "month" ? "byMonth" : "byYear")}
            </button>
          ))}
          <span className="ml-auto text-xs text-ink/60">{s.caption}</span>
        </div>
        <TrafficChart rows={rows} labels={{ visitors: t("visitors"), connected: t("connected") }} />
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm" data-testid="traffic-table">
            <thead className="sticky top-0 bg-white text-left text-xs text-ink/60">
              <tr><th className="py-1 font-medium"></th><th className="py-1 text-right font-medium">{t("visitorsShort")}</th><th className="py-1 text-right font-medium">{t("connectedShort")}</th><th className="py-1 text-right font-medium">{t("pagesShort")}</th></tr>
            </thead>
            <tbody>
              {tableRows.map((p) => (
                <tr key={String(p.k)} className="border-t border-black/5">
                  <td className="py-1.5 first-letter:uppercase">{s.long(p)}</td>
                  <td className="py-1.5 text-right font-semibold">{n(p.visitors)}</td>
                  <td className="py-1.5 text-right">{n(p.connected)}</td>
                  <td className="py-1.5 text-right text-ink/70">{n(p.pages)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-ink/60">{t("intro")} {t("since")}</p>
    </div>
  );
}

function Tile({ title, value, sub, testId }: { title: string; value: string; sub: string; testId?: string }) {
  return (
    <div className="card p-3" data-testid={testId}>
      <p className="text-xs text-ink/60 first-letter:uppercase">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-ink/60">{sub}</p>
    </div>
  );
}
