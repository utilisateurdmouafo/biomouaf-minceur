import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/config/brand";

/** priceFcfa = prix payé (réduit si promo) ; basePriceFcfa = prix normal, barré quand il y a une promo. */
export type ProductCard = { id: string; slug: string; name: string; priceFcfa: number; basePriceFcfa: number; promoPercent: number; isNew: boolean; images: string[]; spaceId: string | null };
export type ProductDetail = ProductCard & { description: string };

type Row = {
  id: string; slug: string; name_fr: string; name_en: string; desc_fr: string; desc_en: string; price_fcfa: number; sale_price_fcfa: number; promo_percent: number; is_new: boolean; category_id: string | null;
  product_images: { url: string; position: number }[];
};

function toCard(r: Row, locale: Locale): ProductCard {
  return {
    id: r.id,
    slug: r.slug,
    name: locale === "en" ? r.name_en : r.name_fr,
    priceFcfa: r.sale_price_fcfa,
    basePriceFcfa: r.price_fcfa,
    promoPercent: r.promo_percent,
    isNew: r.is_new,
    images: [...r.product_images].sort((a, b) => a.position - b.position).map((i) => i.url),
    spaceId: r.category_id,
  };
}

const COLS = "id, slug, name_fr, name_en, desc_fr, desc_en, price_fcfa, sale_price_fcfa, promo_percent, is_new, category_id, product_images(url, position)";

export type Space = { id: string; slug: string; name: string; description: string; image: string | null };

/** Espaces actifs (Minceur, Santé…), avec la photo du premier produit visible pour illustrer la carte. */
export async function getSpaces(locale: Locale): Promise<Space[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories")
    .select("id, slug, name_fr, name_en, desc_fr, desc_en, products(position, active, product_images(url, position))")
    .eq("active", true).order("position");
  if (error) throw error;
  type R = { id: string; slug: string; name_fr: string; name_en: string; desc_fr: string; desc_en: string;
    products: { position: number; active: boolean; product_images: { url: string; position: number }[] }[] };
  return (data as R[]).map((c) => {
    const first = c.products.filter((p) => p.active && p.product_images.length).sort((a, b) => a.position - b.position)[0];
    const img = first ? [...first.product_images].sort((a, b) => a.position - b.position)[0].url : null;
    return { id: c.id, slug: c.slug, name: locale === "en" ? c.name_en : c.name_fr, description: locale === "en" ? c.desc_en : c.desc_fr, image: img };
  });
}

/** Produits actifs, dans l'ordre choisi par le gérant (la RLS cache les inactifs), éventuellement d'un seul espace. */
export async function getProducts(locale: Locale, spaceId?: string): Promise<ProductCard[]> {
  const supabase = await createClient();
  let q = supabase.from("products").select(COLS).eq("active", true);
  if (spaceId) q = q.eq("category_id", spaceId);
  const { data, error } = await q.order("position").order("name_fr");
  if (error) throw error;
  return (data as Row[]).map((r) => toCard(r, locale));
}

export async function getProduct(slug: string, locale: Locale): Promise<ProductDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select(COLS).eq("slug", slug).eq("active", true).maybeSingle();
  if (!data) return null;
  const r = data as Row;
  return { ...toCard(r, locale), description: locale === "en" ? r.desc_en : r.desc_fr };
}
