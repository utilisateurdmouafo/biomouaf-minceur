import { setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProductsManager, type AdminProduct } from "@/features/admin/ProductsManager";

export default async function ProductsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/produits");
  const supabase = await createClient();
  const en = locale === "en";
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("products").select("id, slug, name_fr, price_fcfa, sale_price_fcfa, promo_percent, is_new, active, position, category_id, product_images(url, position), stock(qty, boutique_id)").eq("archived", false).order("position").order("name_fr"),
    supabase.from("categories").select("id, name_fr, name_en").order("position"),
  ]);
  const { data: shops } = await supabase.from("boutiques").select("id, name").order("name");
  const spaces = (cats ?? []).map((c) => ({ id: c.id, name: (en && c.name_en) || c.name_fr }));
  const spaceName = new Map(spaces.map((s) => [s.id, s.name]));
  const products: AdminProduct[] = (data ?? []).map((p) => ({
    id: p.id, name: p.name_fr, price: p.price_fcfa, salePrice: p.sale_price_fcfa, promoPercent: p.promo_percent, isNew: p.is_new, active: p.active, example: p.slug.startsWith("exemple-"),
    img: [...p.product_images].sort((a, b) => a.position - b.position)[0]?.url ?? null,
    spaceId: p.category_id, spaceName: p.category_id ? spaceName.get(p.category_id) ?? null : null,
    stock: (p.stock ?? []).reduce((n, s) => n + (s.qty ?? 0), 0),
    // stock de chaque boutique (le panier ne vend que ce que la boutique de la cliente a)
    stocks: (shops ?? []).map((b) => ({ shop: b.name.replace(/^Boutique\s+\S+\s+\((.*)\)$/, "$1"), qty: (p.stock ?? []).find((s) => s.boutique_id === b.id)?.qty ?? 0 })),
  }));
  return <ProductsManager products={products} spaces={spaces} />;
}
