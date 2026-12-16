import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getMyDeliveries } from "@/features/livraison/queries";
import { DeliveryCard } from "@/features/livraison/DeliveryCard";
import { AvailabilityToggle } from "@/features/livraison/AvailabilityToggle";
import { Examples } from "@/features/exemples/Examples";

export default async function LivreurPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["livreur", "gerant"], "/pro/livreur");
  const deliveries = await getMyDeliveries();
  const t = await getTranslations("pro.livreur");
  const active = deliveries.filter((d) => d.status !== "livree");
  const done = deliveries.filter((d) => d.status === "livree");
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
      <AvailabilityToggle available={profile.available} />
      {active.length === 0 ? <Examples kind="deliveries" fallback={<p className="text-sm text-ink/70">{t("none")}</p>} /> : <ul className="space-y-2">{active.map((d) => <DeliveryCard key={d.order_id} d={d} />)}</ul>}
      {done.length > 0 && (
        <>
          <h2 className="pt-2 text-sm font-semibold text-ink/70">{t("done")}</h2>
          <ul className="space-y-2 opacity-70">{done.map((d) => <DeliveryCard key={d.order_id} d={d} />)}</ul>
        </>
      )}
    </div>
  );
}
