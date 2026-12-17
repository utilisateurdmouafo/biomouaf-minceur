"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { setItemAvailability } from "./boutique-actions";
import type { OrderDetail } from "./queries";

/** La boutique coche chaque article : « J'ai » / « Je n'ai pas ». L'écran change tout de suite, la base suit. */
export function ItemsCheck({ order }: { order: OrderDetail }) {
  const t = useTranslations("pro.shop");
  const [state, setState] = useState<Record<string, boolean | null>>(
    Object.fromEntries(order.order_items.map((i) => [i.product_id, i.available])),
  );
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const set = (productId: string, available: boolean) => {
    const before = state[productId];
    setState((s) => ({ ...s, [productId]: available }));
    setError(null);
    start(async () => {
      const r = await setItemAvailability(order.id, productId, available);
      if (!r.ok) { setState((s) => ({ ...s, [productId]: before })); setError(t("error", { message: r.message })); }
    });
  };
  const values = Object.values(state);
  const missing = values.filter((v) => v === false).length;
  const done = values.every((v) => v !== null);
  return (
    <section className="card space-y-3 p-3" data-testid="items-check">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t("checkTitle")}</h2>
        {done && (missing === 0
          ? <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary-dark" data-testid="all-there">{t("allThere")}</span>
          : <span className="rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-red-700">{t("missing", { n: missing })}</span>)}
      </div>
      <p className="text-sm text-ink/70">{t("checkHint")}</p>
      <ul className="space-y-2">
        {order.order_items.map((i) => {
          const v = state[i.product_id];
          return (
            <li key={i.product_id} className={`space-y-2 rounded-xl border p-2.5 ${v === true ? "border-primary/40 bg-primary/5" : v === false ? "border-red-300 bg-red-50" : "border-black/10"}`} data-testid="check-item">
              <p className="text-[15px] font-medium">{i.qty} × {i.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => set(i.product_id, true)} aria-pressed={v === true}
                  className={`btn min-h-11 text-sm ${v === true ? "bg-primary text-white" : "border border-primary/30 bg-white text-primary-dark"}`}>✓ {t("have")}</button>
                <button type="button" onClick={() => set(i.product_id, false)} aria-pressed={v === false}
                  className={`btn min-h-11 text-sm ${v === false ? "bg-red-700 text-white" : "border border-red-300 bg-white text-red-700"}`}>✕ {t("haveNot")}</button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
