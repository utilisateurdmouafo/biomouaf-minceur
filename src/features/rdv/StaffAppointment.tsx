"use client";
import { useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { waLink } from "@/lib/whatsapp";
import { formatFcfa } from "@/lib/money";
import { cancelAppointment, setVisioLink, validateAppointmentPayment } from "./actions";
import type { AppointmentRow } from "./queries";

export function StaffAppointment({ a, showBoutique, canEdit, canValidate }: { a: AppointmentRow; showBoutique: boolean; canEdit: boolean; canValidate: boolean }) {
  const t = useTranslations("pro.diet");
  const tr = useTranslations("rdv");
  const format = useFormatter();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState(a.visio_link ?? "");
  const when = format.dateTime(new Date(a.starts_at), { dateStyle: "full", timeStyle: "short", timeZone: brand.timezone });
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  return (
    <li className="card space-y-2 p-3 text-sm" data-testid="appointment">
      <p className="font-semibold">{when}</p>
      <p>
        {tr(a.type)} · {a.mode === "visio" ? `${tr("visio")} (${tr(a.visio_channel ?? "whatsapp")})` : tr("inShop")}
        {showBoutique && a.boutiques ? ` · ${a.boutiques.name}` : ""}
      </p>
      <p className="text-ink/70">{t("client")} : {a.client?.full_name || a.client?.phone} {a.client?.phone && <a className="underline" href={`tel:${a.client.phone}`}>{a.client.phone}</a>}</p>
      <p className="text-xs">{tr(`paymentStatus.${a.payment_status}`)} · {formatFcfa(a.price_fcfa)}{a.payment_code ? ` · ${a.payment_code}` : ""}</p>
      {canValidate && a.payment_status === "a_verifier" && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" disabled={pending} onClick={() => run(() => validateAppointmentPayment(a.id, true))}>{t("paid")}</button>
          <button className="btn-outline" disabled={pending} onClick={() => run(() => validateAppointmentPayment(a.id, false))}>{t("refused")}</button>
        </div>
      )}
      {canEdit && a.mode === "visio" && (
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); run(() => setVisioLink(a.id, link)); }}>
          <input className="input" aria-label={t("visioLink")} placeholder={t("visioLink")} value={link} onChange={(e) => setLink(e.target.value)} />
          <button className="btn-outline shrink-0" disabled={pending}>{t("saveLink")}</button>
        </form>
      )}
      {canEdit && a.client?.phone && (
        <a className="btn-outline w-full" target="_blank" rel="noopener"
          href={waLink(a.client.phone, t("whatsappText", { brand: brand.name, date: when, link: a.visio_link ?? "" }))}>{t("sendWhatsapp")}</a>
      )}
      {canEdit && (
        <button className="btn w-full text-red-700 underline" disabled={pending} onClick={() => run(() => cancelAppointment(a.id))}>{t("cancel")}</button>
      )}
    </li>
  );
}
