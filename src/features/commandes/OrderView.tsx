import { getFormatter, getTranslations } from "next-intl/server";
import { formatFcfa } from "@/lib/money";
import type { OrderDetail } from "./queries";

/** Récapitulatif et suivi d'une commande, partagé entre l'espace client et les espaces pro. */
export async function OrderView({ order }: { order: OrderDetail }) {
  const t = await getTranslations("orders");
  const tc = await getTranslations("cart");
  const tq = await getTranslations("quotes");
  const format = await getFormatter();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-primary">{t("title", { number: order.number })}</h1>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary" data-testid="order-status" data-status={order.status}>
          {t(`status.${order.status}`)}
        </span>
      </div>

      <section className="card space-y-2 p-3 text-sm">
        <h2 className="font-semibold">{t("items")}</h2>
        <ul className="space-y-1">
          {order.order_items.map((i) => (
            <li key={i.product_id} className="flex justify-between gap-2">
              <span className="min-w-0">
                {i.qty} × {i.name}
                {i.available === false && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700" data-testid="item-unavailable">{t("itemUnavailable")}</span>}
              </span>
              <span className="shrink-0">{formatFcfa(i.qty * i.unit_price_fcfa)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-black/5 pt-2">
          {order.delivery_fee_fcfa > 0 && (
            <div className="flex justify-between"><dt>{tc("deliveryFee")}</dt><dd>{formatFcfa(order.delivery_fee_fcfa)}</dd></div>
          )}
          {order.cashout_fee_fcfa > 0 && (
            <div className="flex justify-between"><dt>{tc("momoFee")}</dt><dd>{formatFcfa(order.cashout_fee_fcfa)}</dd></div>
          )}
          <div className="flex justify-between font-bold"><dt>{tc("total")}</dt><dd>{formatFcfa(order.total_fcfa)}</dd></div>
        </dl>
        {order.payment_operator && order.payment_code && (
          <p className="text-xs text-ink/70">{t("paidWith", { operator: tc(order.payment_operator), code: order.payment_code })}</p>
        )}
      </section>

      <section className="card space-y-1 p-3 text-sm">
        <h2 className="font-semibold">{order.mode === "livraison" ? t("delivery") : order.mode === "devis" ? tq("orderLabel") : t("pickup")}</h2>
        {order.mode === "devis" ? null : order.mode === "livraison" ? (
          <p>{[order.address, order.quarter, order.city].filter(Boolean).join(", ")}</p>
        ) : (
          <p>{order.pickup_points?.name}{order.pickup_points?.address ? ` — ${order.pickup_points.address}` : ""}</p>
        )}
        <p className="text-ink/70">{order.contact_name} · {order.contact_phone}</p>
        {order.agency_name && <p data-testid="agency">{t("agency", { name: order.agency_name, number: order.shipment_number ?? "—" })}</p>}
      </section>

      <section className="card space-y-2 p-3 text-sm">
        <h2 className="font-semibold">{t("history")}</h2>
        <ol className="space-y-2 border-l-2 border-primary/30 pl-3">
          {order.order_events.map((e, i) => (
            <li key={i}>
              <p className="font-medium">{t(`status.${e.status}`)}</p>
              {e.note && <p className="text-ink/70">{e.note}</p>}
              <p className="text-xs text-ink/70">{format.dateTime(new Date(e.created_at), { dateStyle: "medium", timeStyle: "short" })}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
