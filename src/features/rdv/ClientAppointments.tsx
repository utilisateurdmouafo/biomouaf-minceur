"use client";
import { useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { brand } from "@/config/brand";
import { localDay } from "@/lib/dates";
import { Link } from "@/i18n/navigation";
import { formatFcfa } from "@/lib/money";
import { cancelAppointment } from "./actions";

export type ClientAppointment = {
  id: string; type: "bilan" | "suivi"; mode: "boutique" | "visio"; starts_at: string; status: "confirme" | "annule";
  visio_link: string | null; visio_channel: "whatsapp" | "meet" | null; payment_status: "sur_place" | "attente" | "a_verifier" | "payee" | "refuse"; boutique: string;
  refund_status?: "a_rembourser" | "rembourse" | null; refund_fcfa?: number | null;
};

export function ClientAppointments({ list }: { list: ClientAppointment[] }) {
  const t = useTranslations("rdv");
  const format = useFormatter();
  const [pending, start] = useTransition();
  const today = localDay(0);
  if (list.length === 0) return <p className="text-sm text-ink/70">{t("none")}</p>;
  return (
    <ul className="space-y-2">
      {list.map((a) => {
        const day = new Intl.DateTimeFormat("en-CA", { timeZone: brand.timezone }).format(new Date(a.starts_at));
        const canCancel = a.status === "confirme" && day > today;
        return (
          <li key={a.id} className={`card space-y-1 p-3 text-sm ${a.status === "annule" ? "opacity-60" : ""}`} data-testid="my-appointment">
            <p className="font-semibold">{format.dateTime(new Date(a.starts_at), { dateStyle: "full", timeStyle: "short", timeZone: brand.timezone })}</p>
            <p>{t(a.type)} · {a.mode === "visio" ? t("visio") : `${t("onSite")} · ${a.boutique}`}</p>
            <p className="text-xs text-ink/70">{a.status === "annule" ? t("cancelled") : t(`paymentStatus.${a.payment_status}`)}</p>
            {a.status === "confirme" && (a.payment_status === "attente" || a.payment_status === "refuse") && (
              <Link href={`/compte/rendez-vous/${a.id}`} className="btn-primary w-full" data-testid="pay-appointment">{t("payNowLink")}</Link>
            )}
            {a.refund_status && <p className="text-xs font-semibold text-accent">{t(a.refund_status === "a_rembourser" ? "refundToDo" : "refundDone", { amount: formatFcfa(a.refund_fcfa ?? 0) })}</p>}
            {a.status === "confirme" && a.mode === "visio" && (
              a.visio_link?.startsWith("http") ? <a className="btn-primary w-full" href={a.visio_link} target="_blank" rel="noopener">{t("join")}</a>
                : <p className="text-xs">{a.visio_link || t("linkSoon")}</p>
            )}
            {canCancel && (
              <button className="text-xs text-red-700 underline" disabled={pending}
                onClick={() => start(async () => { await cancelAppointment(a.id); })}>{t("cancel")}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
