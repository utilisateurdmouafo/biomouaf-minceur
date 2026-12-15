"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { waLink } from "@/lib/whatsapp";
import { markDelivered, markEnRoute } from "./actions";
import type { LivreurDelivery } from "./queries";

export function DeliveryCard({ d }: { d: LivreurDelivery }) {
  const t = useTranslations("pro.livreur");
  const router = useRouter();
  const [pending, start] = useTransition();
  const o = d.orders;
  const where = [o.address, o.quarter, o.city].filter(Boolean).join(", ");
  const act = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  return (
    <li className="card space-y-2 p-3 text-sm" data-testid="delivery" data-status={d.status}>
      <p className="font-semibold">{t("order", { number: o.number })} · {o.contact_name}</p>
      <p>{where}</p>
      <p className="text-xs text-ink/70">{o.order_items.map((i) => `${i.qty} × ${i.name}`).join(" · ")}</p>
      {o.contact_phone && (
        <div className="grid grid-cols-3 gap-1.5">
          <a className="btn-outline min-h-10 px-2 text-xs" href={`tel:${o.contact_phone}`}>{t("call")}</a>
          <a className="btn-outline min-h-10 px-2 text-xs" target="_blank" rel="noopener"
             href={waLink(o.contact_phone, t("whatsappText", { brand: brand.name, number: o.number }))}>{t("whatsapp")}</a>
          <a className="btn-outline min-h-10 px-2 text-xs" target="_blank" rel="noopener"
             href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${where}, ${brand.country.code}`)}`}>{t("map")}</a>
        </div>
      )}
      {d.status === "attribuee" && <button className="btn-accent w-full" disabled={pending} onClick={() => act(() => markEnRoute(d.order_id))}>{t("enRoute")}</button>}
      {d.status === "en_route" && <button className="btn-primary w-full" disabled={pending} onClick={() => act(() => markDelivered(d.order_id))}>{t("delivered")}</button>}
    </li>
  );
}
