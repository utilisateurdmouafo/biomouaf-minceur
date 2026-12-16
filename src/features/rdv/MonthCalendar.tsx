"use client";
import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { getMonthSlots, type MonthDay } from "./actions";

const MAX_MONTHS_AHEAD = 3;

function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** Calendrier Biomouaf : tout le mois d'un coup, jours libres en vert, jours complets barrés, jours fermés grisés. */
export function MonthCalendar({ boutiqueId, today, selected, onSelect }: {
  boutiqueId: string; today: string; selected: string | null; onSelect: (day: string) => void;
}) {
  const t = useTranslations("rdv");
  const format = useFormatter();
  const first = `${today.slice(0, 7)}-01`;
  const [month, setMonth] = useState(first);
  const [days, setDays] = useState<MonthDay[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setDays(null);
    getMonthSlots(boutiqueId, month).then((d) => {
      if (cancelled) return;
      setDays(d);
      // premier jour libre choisi d'office si rien n'est choisi dans ce mois
      if (!selected || selected.slice(0, 7) !== month.slice(0, 7)) {
        const firstFree = d.find((x) => x.free > 0 && x.day >= today);
        if (firstFree) onSelect(firstFree.day);
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharger seulement au changement de mois ou de boutique
  }, [boutiqueId, month]);

  const offset = (new Date(`${month}T12:00:00Z`).getUTCDay() + 6) % 7; // lundi en premier
  const weekdays = Array.from({ length: 7 }, (_, i) => format.dateTime(new Date(Date.UTC(2024, 0, 1 + i, 12)), { weekday: "narrow" }));
  const canPrev = month > first;
  const canNext = month < addMonths(first, MAX_MONTHS_AHEAD - 1);
  const title = format.dateTime(new Date(`${month}T12:00:00Z`), { month: "long", year: "numeric" });

  return (
    <div className="card space-y-2 p-3" data-testid="calendar" aria-label={t("calendar")}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={!canPrev} onClick={() => setMonth(addMonths(month, -1))} aria-label={t("prevMonth")} data-testid="prev-month"
          className="inline-flex size-9 items-center justify-center rounded-full text-primary hover:bg-primary/10 disabled:opacity-30">
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg>
        </button>
        <p className="font-serif text-lg font-semibold capitalize text-primary" data-testid="month-title" aria-live="polite">{title}</p>
        <button type="button" disabled={!canNext} onClick={() => setMonth(addMonths(month, 1))} aria-label={t("nextMonth")} data-testid="next-month"
          className="inline-flex size-9 items-center justify-center rounded-full text-primary hover:bg-primary/10 disabled:opacity-30">
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-ink/50" aria-hidden>
        {weekdays.map((w, i) => <span key={i}>{w}</span>)}
      </div>
      <div className={`grid grid-cols-7 gap-1 transition-opacity ${days ? "" : "opacity-40"}`} role="grid">
        {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
        {(days ?? placeholder(month)).map((d) => {
          const n = Number(d.day.slice(8));
          const past = d.day < today;
          const closed = past || d.total === 0;
          const full = !closed && d.free === 0;
          const isSel = d.day === selected;
          const state = closed ? "closed" : full ? "full" : "free";
          return (
            <button
              key={d.day}
              type="button"
              disabled={closed || full || !days}
              onClick={() => onSelect(d.day)}
              data-testid="cal-day"
              data-day={d.day}
              data-state={state}
              aria-pressed={isSel}
              aria-label={`${format.dateTime(new Date(`${d.day}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long" })} : ${closed ? t("closed") : full ? t("full") : t("freeCount", { n: d.free })}`}
              className={`relative flex aspect-square min-h-10 flex-col items-center justify-center rounded-xl text-sm font-semibold transition-colors duration-150 ${
                isSel ? "bg-primary text-white shadow-sm"
                : closed ? "text-ink/25"
                : full ? "bg-[#fbe9e7] text-[#b42318]/70 line-through"
                : "bg-primary/8 text-primary ring-1 ring-primary/20 hover:bg-primary/15"}`}
            >
              {n}
              {!closed && !full && <span className={`mt-0.5 h-1 w-1 rounded-full ${isSel ? "bg-white" : "bg-primary"}`} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-1 text-xs text-ink/70">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-primary/15 ring-1 ring-primary/30" />{t("free")}</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-[#fbe9e7]" />{t("full")}</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-black/5" />{t("closed")}</span>
      </div>
    </div>
  );
}

function placeholder(month: string): MonthDay[] {
  const [y, m] = month.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => ({ day: `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`, free: 0, total: 0 }));
}
