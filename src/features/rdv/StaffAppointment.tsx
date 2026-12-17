"use client";
import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { brand } from "@/config/brand";
import { waLink } from "@/lib/whatsapp";
import { formatFcfa } from "@/lib/money";
import { cancelAppointment, markAbsent, markRefunded, setVisioLink, validateAppointmentPayment } from "./actions";
import type { AppointmentRow } from "./queries";

export function StaffAppointment({ a, showBoutique, canEdit, canValidate }: { a: AppointmentRow; showBoutique: boolean; canEdit: boolean; canValidate: boolean }) {
  const t = useTranslations("pro.diet");
  const tr = useTranslations("rdv");
  const format = useFormatter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState(a.visio_link ?? "");
  const when = format.dateTime(new Date(a.starts_at), { dateStyle: "full", timeStyle: "short", timeZone: brand.timezone });
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); });
  return (
    <li className="card space-y-2 p-3 text-sm" data-testid="appointment">
      <p className="font-semibold">{when}</p>
      <p>
        {tr(a.type)} · {a.mode === "visio" ? `${tr("visio")} (${tr(a.visio_channel ?? "whatsapp")})` : tr("onSite")}
        {showBoutique && a.boutiques ? ` · ${a.boutiques.name}` : ""}
      </p>
      <p className="text-ink/70">{t("client")} : {a.client?.full_name || a.client?.phone} {a.client?.phone && <a className="underline" href={`tel:${a.client.phone}`}>{a.client.phone}</a>}</p>
      <p className="text-xs">{tr(`paymentStatus.${a.payment_status}`)} · {formatFcfa(a.price_fcfa)}{a.payment_code ? ` · ${a.payment_code}` : ""}</p>
      {canValidate && a.payment_status === "a_verifier" && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" disabled={pending} aria-busy={pending} onClick={() => run(() => validateAppointmentPayment(a.id, true))}>{t("paid")}</button>
          <button className="btn-outline" disabled={pending} aria-busy={pending} onClick={() => run(() => validateAppointmentPayment(a.id, false))}>{t("refused")}</button>
        </div>
      )}
      {a.refund_status && (
        <p className={`rounded-lg px-2 py-1 text-xs font-semibold ${a.refund_status === "a_rembourser" ? "bg-accent/10 text-accent" : "bg-primary/10 text-primary-dark"}`} data-testid="refund-status">
          {tr(a.refund_status === "a_rembourser" ? "refundToDo" : "refundDone", { amount: formatFcfa(a.refund_fcfa ?? 0) })}
        </p>
      )}
      {canEdit && a.status === "confirme" && a.payment_status === "payee" && !a.attendance && new Date(a.starts_at) < new Date() && (
        <button className="btn-outline w-full" disabled={pending} aria-busy={pending} data-testid="mark-absent"
          onClick={() => { if (window.confirm(tr("absentConfirm", { amount: formatFcfa(Math.floor(a.price_fcfa / 2)) }))) run(() => markAbsent(a.id)); }}>{tr("markAbsent")}</button>
      )}
      {canEdit && a.refund_status === "a_rembourser" && (
        <button className="btn-primary w-full" disabled={pending} aria-busy={pending} data-testid="mark-refunded" onClick={() => run(() => markRefunded(a.id))}>{tr("markRefunded", { amount: formatFcfa(a.refund_fcfa ?? 0) })}</button>
      )}
      {canEdit && a.mode === "visio" && (
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); run(() => setVisioLink(a.id, link)); }}>
          <input className="input" aria-label={t("visioLink")} placeholder={t("visioLink")} value={link} onChange={(e) => setLink(e.target.value)} />
          <button className="btn-outline shrink-0" disabled={pending} aria-busy={pending}>{t("saveLink")}</button>
        </form>
      )}
      {canEdit && a.client?.phone && (
        <a className="btn-outline w-full" target="_blank" rel="noopener"
          href={waLink(a.client.phone, t("whatsappText", { brand: brand.name, date: when, link: a.visio_link ?? "" }))}>{t("sendWhatsapp")}</a>
      )}
      {canEdit && (
        <button className="btn w-full text-red-700 underline" disabled={pending} aria-busy={pending} onClick={() => run(() => cancelAppointment(a.id))}>{t("cancel")}</button>
      )}
    </li>
  );
}
