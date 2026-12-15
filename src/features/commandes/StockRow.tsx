"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { setStock } from "./boutique-actions";

export function StockRow({ productId, boutiqueId, name, qty }: { productId: string; boutiqueId: string; name: string; qty: number }) {
  const t = useTranslations("pro.shop");
  const [value, setValue] = useState(String(qty));
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  return (
    <li className="card flex items-center gap-2 p-2 text-sm" data-testid="stock-row">
      <span className="min-w-0 flex-1">{name}</span>
      <form className="flex items-center gap-1" onSubmit={(e) => {
        e.preventDefault();
        start(async () => setState((await setStock(productId, boutiqueId, Number(value))).ok ? "saved" : "error"));
      }}>
        <input aria-label={t("qty")} type="number" min={0} inputMode="numeric" className="input w-20" value={value} onChange={(e) => { setValue(e.target.value); setState("idle"); }} />
        <button className="btn-outline min-h-11 px-3" disabled={pending}>OK</button>
      </form>
      {state === "saved" && <span className="text-xs text-primary">{t("saved")}</span>}
      {state === "error" && <span className="text-xs text-red-700">✕</span>}
    </li>
  );
}
