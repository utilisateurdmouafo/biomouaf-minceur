"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { formatFcfa } from "@/lib/money";
import { waLink } from "@/lib/whatsapp";
import * as A from "./boutique-actions";
import type { OrderDetail } from "./queries";

export function ShopOrderActions({ order, livreurs }: { order: OrderDetail; livreurs: { id: string; full_name: string; phone: string }[] }) {
  const t = useTranslations("pro.shop");
  const tc = useTranslations("cart");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [livreur, setLivreur] = useState("");
  const [agency, setAgency] = useState("");
  const [shipment, setShipment] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(t("error", { message: res.message ?? "" }));
    });

  const s = order.status;
  const isLivreur = order.mode === "livraison" && order.delivery_method === "livreur";
  const isAgence = order.mode === "livraison" && order.delivery_method === "agence";

  return (
    <section className="card space-y-3 p-3" data-testid="shop-actions">
      {order.contact_phone && (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="font-semibold">{t("clientContact")} :</span>
          <a className="underline" href={`tel:${order.contact_phone}`}>{t("call")}</a>
          <a className="underline" href={waLink(order.contact_phone)} target="_blank" rel="noopener">{t("whatsapp")}</a>
        </div>
      )}

      {s === "paiement_a_verifier" && order.payment_operator && (
        <>
          <p className="rounded-xl bg-accent/10 p-2 text-sm">
            {t("verifyHint", { operator: tc(order.payment_operator), amount: formatFcfa(order.total_fcfa), code: order.payment_code ?? "" })}
          </p>
          {!rejecting ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <button className="btn-primary" disabled={pending} aria-busy={pending} onClick={() => run(() => A.validatePayment(order.id))}>{t("validate")}</button>
              <button className="btn-outline" disabled={pending} aria-busy={pending} onClick={() => setRejecting(true)}>{t("reject")}</button>
            </div>
          ) : (
            <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => A.rejectPayment(order.id, reason)); }}>
              <label className="block space-y-1 text-sm">
                <span>{t("rejectReason")}</span>
                <input name="reason" className="input" placeholder={t("rejectPlaceholder")} value={reason} onChange={(e) => setReason(e.target.value)} required />
              </label>
              <button className="btn-accent w-full" disabled={pending} aria-busy={pending}>{t("confirmReject")}</button>
            </form>
          )}
        </>
      )}

      {s === "payee" && (
        <button className="btn-outline w-full" disabled={pending} aria-busy={pending} onClick={() => run(() => A.markPreparing(order.id))}>{t("prepare")}</button>
      )}

      {isLivreur && (s === "payee" || s === "preparation" || s === "attribuee") && (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => A.assignLivreur(order.id, livreur)); }}>
          {livreurs.length === 0 ? (
            <p className="text-sm text-ink/70">{t("noLivreur")}</p>
          ) : (
            <>
              <select name="livreur" className="input" value={livreur} onChange={(e) => setLivreur(e.target.value)} required>
                <option value="">{t("chooseLivreur")}</option>
                {livreurs.map((l) => <option key={l.id} value={l.id}>{l.full_name || l.phone}</option>)}
              </select>
              <button className="btn-primary w-full" disabled={pending || !livreur} aria-busy={pending}>{t("assign")}</button>
            </>
          )}
        </form>
      )}

      {isAgence && (s === "payee" || s === "preparation") && (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => A.markShipped(order.id, agency, shipment)); }}>
          <input name="agency" className="input" placeholder={t("agency")} value={agency} onChange={(e) => setAgency(e.target.value)} required />
          <input name="shipment" className="input" placeholder={t("shipment")} value={shipment} onChange={(e) => setShipment(e.target.value)} required />
          <button className="btn-primary w-full" disabled={pending} aria-busy={pending}>{t("ship")}</button>
        </form>
      )}

      {(order.mode === "retrait" || order.mode === "devis") && (s === "payee" || s === "preparation") && (
        <button className="btn-primary w-full" disabled={pending} aria-busy={pending} onClick={() => run(() => A.markReadyForPickup(order.id))}>{t("ready")}</button>
      )}
      {s === "pret_a_retirer" && (
        <button className="btn-primary w-full" disabled={pending} aria-busy={pending} onClick={() => run(() => A.markPickedUp(order.id))}>{t("pickedUp")}</button>
      )}

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
