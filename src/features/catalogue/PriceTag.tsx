import { formatFcfa } from "@/lib/money";

/** Prix payé, avec l'ancien prix barré quand le produit est en promo. */
export function PriceTag({ price, base, className = "", large = false }: { price: number; base: number; className?: string; large?: boolean }) {
  const promo = base > price;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-1.5 ${className}`} data-testid="price">
      <span className={`font-bold text-accent ${large ? "text-xl" : "text-sm"}`}>{formatFcfa(price)}</span>
      {promo && <s className={`text-ink/50 ${large ? "text-sm" : "text-xs"}`} data-testid="old-price">{formatFcfa(base)}</s>}
    </p>
  );
}

/** Pastilles « Nouveau » et « -20 % » posées sur la photo. */
export function ProductBadges({ isNew, promoPercent, newLabel }: { isNew: boolean; promoPercent: number; newLabel: string }) {
  if (!isNew && !promoPercent) return null;
  return (
    <div className="pointer-events-none absolute left-1.5 top-1.5 z-10 flex flex-col items-start gap-1">
      {promoPercent > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white shadow-sm" data-testid="badge-promo">-{promoPercent} %</span>}
      {isNew && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white shadow-sm" data-testid="badge-new">{newLabel}</span>}
    </div>
  );
}
