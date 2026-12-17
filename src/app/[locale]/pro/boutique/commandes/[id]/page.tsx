import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getOrder } from "@/features/commandes/queries";
import { getAvailableLivreurs } from "@/features/commandes/shop-queries";
import { OrderView } from "@/features/commandes/OrderView";
import { ShopOrderActions } from "@/features/commandes/ShopOrderActions";
import { ItemsCheck } from "@/features/commandes/ItemsCheck";

export default async function ShopOrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireRole(["boutique", "gerant"], `/pro/boutique/commandes/${id}`);
  const order = await getOrder(id);
  if (!order) notFound();
  const livreurs = order.status === "payee" || order.status === "preparation" || order.status === "attribuee" ? await getAvailableLivreurs() : [];
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <ShopOrderActions order={order} livreurs={livreurs} />
      {!["livree", "retiree", "annulee"].includes(order.status) && <ItemsCheck order={order} />}
      <OrderView order={order} />
    </div>
  );
}
