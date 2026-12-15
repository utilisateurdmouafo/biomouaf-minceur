import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getOrder } from "@/features/commandes/queries";
import { OrderView } from "@/features/commandes/OrderView";
import { ClientOrderActions } from "@/features/commandes/ClientOrderActions";

export default async function ClientOrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client"], `/compte/commandes/${id}`);
  const order = await getOrder(id);
  if (!order || order.client_id !== profile.id) notFound();
  const t = await getTranslations("orders");
  return (
    <div className="mx-auto max-w-xl space-y-4">
      {order.status === "paiement_a_verifier" && <p className="rounded-xl bg-primary/10 p-3 text-sm" data-testid="thanks">{t("thanks")}</p>}
      <OrderView order={order} />
      <ClientOrderActions orderId={order.id} status={order.status} reason={order.payment_rejection_reason} />
    </div>
  );
}
