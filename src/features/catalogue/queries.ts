import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/config/brand";

export type ProductCard = { id: string; slug: string; name: string; priceFcfa: number; images: string[] };
export type ProductDetail = ProductCard & { description: string };

type Row = {
  id: string; slug: string; name_fr: string; name_en: string; desc_fr: string; desc_en: string; price_fcfa: number;
  product_images: { url: string; position: number }[];
};

function toCard(r: Row, locale: Locale): ProductCard {
  return {
    id: r.id,
    slug: r.slug,
    name: locale === "en" ? r.name_en : r.name_fr,
    priceFcfa: r.price_fcfa,
    images: [...r.product_images].sort((a, b) => a.position - b.position).map((i) => i.url),
  };
}

const COLS = "id, slug, name_fr, name_en, desc_fr, desc_en, price_fcfa, product_images(url, position)";

/** Produits actifs, dans l'ordre choisi par le gérant (la RLS cache les inactifs). */
export async function getProducts(locale: Locale): Promise<ProductCard[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select(COLS).eq("active", true).order("position").order("name_fr");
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
