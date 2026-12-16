import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { formatFcfa } from "@/lib/money";
import { getShopCounts, getShopOrders, SHOP_FILTERS, type ShopFilter } from "@/features/commandes/shop-queries";
import { Examples } from "@/features/exemples/Examples";

export default async function ShopOrders({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ statut?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["boutique", "gerant"], "/pro/boutique");
  const { statut } = await searchParams;
  const filter: ShopFilter = statut && statut in SHOP_FILTERS ? (statut as ShopFilter) : "a_verifier";
  const [orders, counts] = await Promise.all([getShopOrders(filter), getShopCounts()]);
  const t = await getTranslations("pro.shop");
  const to = await getTranslations("orders");
  const format = await getFormatter();
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {(Object.keys(SHOP_FILTERS) as ShopFilter[]).map((f) => (
          <Link key={f} href={{ pathname: "/pro/boutique", query: { statut: f } }} data-testid={`filter-${f}`}
            className={`btn min-h-9 px-2 text-xs ${f === filter ? "bg-primary text-white" : "bg-white ring-1 ring-black/10"}`}>
            {t(`filters.${f}`)} ({counts[f]})
          </Link>
        ))}
      </div>
      {orders.length === 0 ? (
        <Examples kind="shopOrders" fallback={<p className="text-sm text-ink/70">{t("none")}</p>} />
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/pro/boutique/commandes/${o.id}`} className="card card-lift press flex items-center justify-between gap-2 p-3 text-sm" data-testid="shop-order">
                <span className="min-w-0">
                  <span className="block font-semibold">{t("order", { number: o.number })} · {o.contact_name}</span>
                  <span className="block text-xs text-ink/70">
                    {to(`status.${o.status}`)} · {o.mode === "livraison" ? to("delivery") : to("pickup")}{o.city ? ` · ${o.city}` : ""}
                    {profile.role === "gerant" && o.boutiques ? ` · ${o.boutiques.name}` : ""}
                  </span>
                  <span className="block text-xs text-ink/70">{format.dateTime(new Date(o.created_at), { dateStyle: "short", timeStyle: "short" })}</span>
                </span>
                <span className="shrink-0 font-bold text-accent">{formatFcfa(o.total_fcfa)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
