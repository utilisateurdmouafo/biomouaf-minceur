"use client";
import dynamic from "next/dynamic";
import type { WeightPoint } from "./queries";

const WeightChart = dynamic(() => import("./WeightChart"), { ssr: false, loading: () => <div className="h-52" /> });

/** Courbe chargée seulement dans le navigateur (Recharts). */
export default function WeightChartClient({ points }: { points: WeightPoint[] }) {
  return <WeightChart points={points} />;
}
