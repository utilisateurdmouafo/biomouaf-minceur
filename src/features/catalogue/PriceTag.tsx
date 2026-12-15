import { formatFcfa } from "@/lib/money";
import type { Badge } from "./queries";

/** Prix payé en gras, avec l'ancien prix barré en gris quand le produit est en promo. */
export function PriceTag({ price, base, className = "", large = false }: { price: number; base: number; className?: string; large?: boolean }) {
  const promo = base > price;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-1.5 ${className}`} data-testid="price">
      <span className={`font-bold text-primary ${large ? "text-xl" : "text-[15px]"}`}>{formatFcfa(price)}</span>
      {promo && <s className={`text-ink/45 ${large ? "text-sm" : "text-xs"}`} data-testid="old-price">{formatFcfa(base)}</s>}
    </p>
  );
}

/** Une seule pastille sur la photo : « -20 % », sinon « Nouveau », sinon « Top vente ». */
export function ProductBadge({ badge, promoPercent, labels }: { badge: Badge | null; promoPercent: number; labels: { new: string; top: string } }) {
  if (!badge) return null;
  const pill = "pointer-events-none absolute left-2 top-2 z-10 rounded-full px-2.5 py-1 text-[11px] font-bold leading-none shadow-sm";
  if (badge === "promo") return <span className={`${pill} bg-gold text-gold-ink`} data-testid="badge-promo">-{promoPercent} %</span>;
  if (badge === "new") return <span className={`${pill} bg-leaf text-white`} data-testid="badge-new">{labels.new}</span>;
  return <span className={`${pill} bg-primary text-white`} data-testid="badge-top">{labels.top}</span>;
}
