"use client";
import dynamic from "next/dynamic";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { localDay } from "@/lib/dates";
import { addWeight } from "./actions";
import type { WeightPoint } from "./queries";

// Le graphique n'est chargé que sur les pages qui l'affichent
const WeightChart = dynamic(() => import("./WeightChart"), { ssr: false, loading: () => <div className="h-52" /> });

export function WeightSection({ clientId, points }: { clientId: string; points: WeightPoint[] }) {
  const t = useTranslations("weight");
  const router = useRouter();
  const [kg, setKg] = useState("");
  const [date, setDate] = useState(localDay(0));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <WeightChart points={points} />
      <form className="grid grid-cols-2 items-end gap-2" onSubmit={(e) => {
        e.preventDefault();
        const value = Number(kg.replace(",", "."));
        if (!(value >= 20 && value <= 300)) return setError(t("invalid"));
        start(async () => {
          const r = await addWeight(clientId, value, date);
          if (!r.ok) return setError(t("invalid"));
          setError(null);
          setKg("");
          router.refresh();
        });
      }}>
        <label className="min-w-0 space-y-1 text-sm font-medium text-ink/80"><span className="whitespace-nowrap">{t("kg")}</span>
          <input name="kg" inputMode="decimal" className="input" value={kg} onChange={(e) => setKg(e.target.value)} required placeholder="75,5" /></label>
        <label className="min-w-0 space-y-1 text-sm font-medium text-ink/80"><span>{t("date")}</span>
          <input name="date" type="date" className="input px-2" value={date} max={localDay(0)} onChange={(e) => setDate(e.target.value)} required /></label>
        <button className="btn-primary col-span-2" disabled={pending}>{t("save")}</button>
        {error && <p role="alert" className="col-span-2 text-sm text-red-700">{error}</p>}
      </form>
    </div>
  );
}
