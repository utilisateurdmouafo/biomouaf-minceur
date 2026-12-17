"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartRow = { label: string; visitors: number; connected: number };

/** Barres : visiteurs (vert) et personnes connectées à leur compte (orange). */
export default function TrafficChart({ rows, labels }: { rows: ChartRow[]; labels: { visitors: string; connected: string } }) {
  return (
    <div className="h-64 w-full" data-testid="traffic-chart" data-points={rows.length}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -24 }} barGap={1}>
          <CartesianGrid stroke="#0000000f" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={8} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
          <Tooltip cursor={{ fill: "#0000000a" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="visitors" name={labels.visitors} fill="var(--brand-primary)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="connected" name={labels.connected} fill="var(--brand-accent)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
