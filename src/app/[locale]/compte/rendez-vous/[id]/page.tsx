import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/config/brand";
import { formatFcfa } from "@/lib/money";
import { PaymentPanel } from "@/features/commandes/PaymentPanel";

/** Un rendez-vous de la cliente : récapitulatif et paiement à l'avance (le créneau est réservé 2 h). */
export default async function MyAppointment({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client", "gerant"], `/compte/rendez-vous/${id}`);
  const supabase = await createClient();
  const { data: a } = await supabase.from("appointments")
    .select("id, client_id, type, mode, starts_at, status, price_fcfa, cashout_fee_fcfa, payment_status, boutiques(name, orange_money_number, mtn_money_number)")
    .eq("id", id).maybeSingle();
  if (!a || a.client_id !== profile.id) notFound();
  const t = await getTranslations("rdv");
  const tc = await getTranslations("cart");
  const format = await getFormatter();
  const b = a.boutiques as unknown as { name: string; orange_money_number: string | null; mtn_money_number: string | null } | null;
  const toPay = a.status === "confirme" && (a.payment_status === "attente" || a.payment_status === "refuse");
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="page-title">{t("detailTitle")}</h1>
      <section className="card space-y-1 p-4 text-sm" data-testid="appointment-summary" data-payment={a.payment_status} data-status={a.status}>
        <p className="font-semibold">{format.dateTime(new Date(a.starts_at), { dateStyle: "full", timeStyle: "short", timeZone: brand.timezone })}</p>
        <p>{t(a.type as "bilan")} · {a.mode === "visio" ? t("visio") : `${t("onSite")} · ${b?.name ?? ""}`}</p>
        <dl className="space-y-1 border-t border-black/5 pt-2">
          <div className="flex justify-between"><dt>{t(a.type as "bilan")}</dt><dd>{formatFcfa(a.price_fcfa)}</dd></div>
          {a.cashout_fee_fcfa > 0 && <div className="flex justify-between"><dt>{tc("momoFee")}</dt><dd>{formatFcfa(a.cashout_fee_fcfa)}</dd></div>}
          <div className="flex justify-between font-bold"><dt>{tc("total")}</dt><dd>{formatFcfa(a.price_fcfa + a.cashout_fee_fcfa)}</dd></div>
        </dl>
        <p className="text-xs text-ink/70" data-testid="appointment-payment-status">{a.status === "annule" ? t("cancelled") : t(`paymentStatus.${a.payment_status}` as "paymentStatus.payee")}</p>
      </section>
      {toPay && (
        <PaymentPanel kind="rdv" orderId={a.id} total={a.price_fcfa + a.cashout_fee_fcfa}
          numbers={{ orange: b?.orange_money_number ?? null, mtn: b?.mtn_money_number ?? null }}
          refusedReason={a.payment_status === "refuse" ? "" : null} />
      )}
      <p className="text-xs text-ink/70">{t("absenceRule")} {t("cancelRule")}</p>
    </div>
  );
}
