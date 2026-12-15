"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFormatter, useTranslations } from "next-intl";
import type { WeightPoint } from "./queries";

/** Courbe d'évolution du poids depuis le départ. */
export default function WeightChart({ points }: { points: WeightPoint[] }) {
  const t = useTranslations("weight");
  const format = useFormatter();
  if (points.length === 0) return <p className="text-sm text-ink/60">{t("empty")}</p>;
  const data = points.map((p) => ({ ...p, label: format.dateTime(new Date(`${p.date}T12:00:00Z`), { day: "numeric", month: "short" }) }));
  const first = points[0].kg;
  const last = points[points.length - 1].kg;
  const diff = Math.round((last - first) * 10) / 10;
  const kgs = points.map((p) => p.kg);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        <span>{t("start", { kg: first })}</span>
        <span className="font-semibold">{t("now", { kg: last })}</span>
        <span className={diff <= 0 ? "text-primary" : "text-accent"}>{t("diff", { diff: diff > 0 ? `+${diff}` : diff })}</span>
      </div>
      <div className="h-52 w-full" data-testid="weight-chart" data-points={points.length}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="#0000000f" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={12} />
            <YAxis domain={[Math.floor(Math.min(...kgs) - 2), Math.ceil(Math.max(...kgs) + 2)]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
            <Tooltip formatter={(v) => [`${v} kg`, ""]} separator="" />
            <Line type="monotone" dataKey="kg" stroke="var(--brand-primary)" strokeWidth={2.5} dot={{ r: 3.5, fill: "var(--brand-primary)" }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
