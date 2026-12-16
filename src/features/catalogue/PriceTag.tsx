import { formatFcfa } from "@/lib/money";
import type { Badge } from "./queries";

/** Prix payé en gras, avec l'ancien prix barré en gris quand le produit est en promo. */
export function PriceTag({ price, base, className = "", large = false }: { price: number; base: number; className?: string; large?: boolean }) {
  const promo = base > price;
  const [amount, currency] = splitFcfa(price);
  return (
    <p className={`flex flex-wrap items-baseline gap-x-1.5 ${className}`} data-testid="price">
      <span className={`font-extrabold text-primary ${large ? "text-2xl" : promo ? "text-lg" : "text-base"}`}>
        {amount}{"\u00a0"}<span className={`font-bold ${large ? "text-sm" : "text-[10px]"}`}>{currency}</span>
      </span>
      {/* ancien prix barré juste à côté (sans la devise sur la carte, pour tenir sur une ligne à 360 px) */}
      {promo && <s className={`text-ink/45 ${large ? "text-base" : "text-xs"}`} data-testid="old-price">{large ? formatFcfa(base) : splitFcfa(base)[0]}</s>}
    </p>
  );
}

function splitFcfa(n: number): [string, string] {
  const s = formatFcfa(n);
  const i = s.lastIndexOf("\u00a0");
  return [s.slice(0, i), s.slice(i + 1)];
}

/** Une seule pastille sur la photo : « -20 % », sinon « Nouveau », sinon « Top vente ». */
export function ProductBadge({ badge, promoPercent, labels }: { badge: Badge | null; promoPercent: number; labels: { new: string; top: string } }) {
  if (!badge) return null;
  const pill = "pointer-events-none absolute left-2 top-2 z-10 rounded-full px-2.5 py-1 text-[11px] font-bold leading-none shadow-sm";
  if (badge === "promo") return <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-gold px-3 py-1.5 text-[14px] font-extrabold leading-none text-gold-ink shadow-md" data-testid="badge-promo">-{promoPercent} %</span>;
  if (badge === "new") return <span className={`${pill} badge-pulse bg-[#e3262e] uppercase tracking-wide text-white shadow-[0_2px_8px_rgba(227,38,46,0.45)]`} data-testid="badge-new">{labels.new}</span>;
  return <span className={`${pill} bg-primary text-white`} data-testid="badge-top">{labels.top}</span>;
}
