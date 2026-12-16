"use client";
import { useState } from "react";

/** Avant / après superposés : on fait glisser le curseur pour comparer. */
export function BeforeAfter({ before, after, labels }: { before: string; after: string; labels: { before: string; after: string; compare: string } }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative aspect-[4/5] w-full select-none overflow-hidden rounded-xl bg-black/5" data-testid="before-after">
      {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire, pas d'optimisation */}
      <img src={before} alt={labels.before} className="absolute inset-0 size-full object-cover" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt={labels.after} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} draggable={false} />
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.4)]" style={{ left: `${pos}%` }}>
        <span className="absolute left-1/2 top-1/2 inline-flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-primary shadow-md">
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg>
        </span>
      </div>
      <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">{labels.before}</span>
      <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white">{labels.after}</span>
      <input
        type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))}
        aria-label={labels.compare}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
        data-testid="before-after-range"
      />
    </div>
  );
}
