import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getOrder } from "@/features/commandes/queries";
import { OrderView } from "@/features/commandes/OrderView";
import { ClientOrderActions } from "@/features/commandes/ClientOrderActions";
import { PaymentPanel } from "@/features/commandes/PaymentPanel";
import { createClient } from "@/lib/supabase/server";

export default async function ClientOrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client"], `/compte/commandes/${id}`);
  const order = await getOrder(id);
  if (!order || order.client_id !== profile.id) notFound();
  const t = await getTranslations("orders");
  const toPay = order.status === "attente_paiement" || order.status === "paiement_refuse";
  const numbers = toPay
    ? await (await createClient()).from("boutiques").select("orange_money_number, mtn_money_number").eq("id", order.boutique_id).single()
        .then(({ data }) => ({ orange: data?.orange_money_number ?? null, mtn: data?.mtn_money_number ?? null }))
    : null;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      {order.status === "paiement_a_verifier" && <p className="rounded-xl bg-primary/10 p-3 text-sm" data-testid="thanks">{t("thanks")}</p>}
      {toPay && numbers && (
        <PaymentPanel orderId={order.id} total={order.total_fcfa} numbers={numbers}
          refusedReason={order.status === "paiement_refuse" ? (order.payment_rejection_reason ?? "") : null} />
      )}
      <OrderView order={order} />
      <ClientOrderActions orderId={order.id} status={order.status} />
    </div>
  );
}
