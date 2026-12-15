import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StockRow } from "@/features/commandes/StockRow";

export default async function StockPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ boutique?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["boutique", "gerant"], "/pro/boutique/stock");
  const supabase = await createClient();
  const { data: boutiques } = await supabase.from("boutiques").select("id, name").order("name");
  const boutiqueId = profile.role === "boutique" ? profile.boutique_id! : ((await searchParams).boutique ?? boutiques?.[0]?.id ?? "");
  const [{ data: products }, { data: stock }] = await Promise.all([
    supabase.from("products").select("id, name_fr, name_en").eq("archived", false).order("position"),
    supabase.from("stock").select("product_id, qty").eq("boutique_id", boutiqueId),
  ]);
  const qty = new Map((stock ?? []).map((s) => [s.product_id, s.qty]));
  const t = await getTranslations("pro.shop");
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("stockTitle")}</h1>
      {profile.role === "gerant" && (
        <form className="flex gap-2">
          <select name="boutique" defaultValue={boutiqueId} className="input">
            {boutiques?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button className="btn-outline">OK</button>
        </form>
      )}
      <ul className="space-y-2">
        {(products ?? []).map((p) => (
          <StockRow key={p.id} productId={p.id} boutiqueId={boutiqueId} name={locale === "en" ? p.name_en : p.name_fr} qty={qty.get(p.id) ?? 0} />
        ))}
      </ul>
    </div>
  );
}
