"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { formatFcfa } from "@/lib/money";

/** Même arrondi que la base (colonne sale_price_fcfa) : aux 50 FCFA près. */
export function promoPrice(price: number, percent: number) {
  return percent > 0 ? Math.round((price * (100 - percent)) / 100 / 50) * 50 : price;
}

/** Cases « Nouveau » et « Promo » + pourcentage, avec l'aperçu du prix réduit. */
export function PromoFields({ isNew = false, isTop = false, promoPercent = 0 }: { isNew?: boolean; isTop?: boolean; promoPercent?: number }) {
  const t = useTranslations("admin");
  const box = useRef<HTMLDivElement>(null);
  const [promo, setPromo] = useState(promoPercent > 0);
  const [pct, setPct] = useState(promoPercent > 0 ? String(promoPercent) : "10");
  const [price, setPrice] = useState(0);

  useEffect(() => {
    const form = box.current?.closest("form");
    const input = form?.querySelector<HTMLInputElement>('input[name="price_fcfa"]');
    if (!form || !input) return;
    const read = () => setPrice(Number(input.value) || 0);
    read();
    form.addEventListener("input", read);
    return () => form.removeEventListener("input", read);
  }, []);

  const n = Math.min(90, Math.max(1, Number(pct) || 0));
  return (
    <div ref={box} className="space-y-2 rounded-xl bg-bg p-3" data-testid="promo-fields">
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="is_new" defaultChecked={isNew} className="size-5 accent-[var(--color-primary)]" /> {t("markNew")}
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="is_top" defaultChecked={isTop} className="size-5 accent-[var(--color-primary)]" data-testid="top-toggle" /> {t("markTop")}
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} className="size-5 accent-[var(--color-accent)]" data-testid="promo-toggle" /> {t("markPromo")}
        </label>
      </div>
      <p className="text-xs text-ink/60">{t("badgesHint")}</p>
      {promo ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <span className="font-medium text-ink/80">{t("promoPercent")}</span>
            <input name="promo_percent" type="number" min={1} max={90} required inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} className="input w-20" />
            <span>%</span>
          </label>
          {price > 0 && (
            <p className="text-sm" data-testid="promo-preview">
              <s className="text-ink/50">{formatFcfa(price)}</s> → <b className="text-accent">{formatFcfa(promoPrice(price, n))}</b>
            </p>
          )}
        </div>
      ) : <input type="hidden" name="promo_percent" value="0" />}
    </div>
  );
}
