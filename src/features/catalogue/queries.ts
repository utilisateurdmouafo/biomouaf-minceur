import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/config/brand";

/** priceFcfa = prix payé (réduit si promo) ; basePriceFcfa = prix normal, barré quand il y a une promo. */
export type Badge = "promo" | "new" | "top";
export type ProductCard = {
  id: string; slug: string; name: string; priceFcfa: number; basePriceFcfa: number; promoPercent: number;
  isNew: boolean; isTop: boolean; fresh: boolean; badge: Badge | null; testimonials: number; createdAt: string; position: number; images: string[]; spaceId: string | null;
};
export type ProductDetail = ProductCard & { description: string };

type Row = {
  id: string; slug: string; name_fr: string; name_en: string; desc_fr: string; desc_en: string; price_fcfa: number; sale_price_fcfa: number; promo_percent: number; is_new: boolean; is_top: boolean; created_at: string; position: number; category_id: string | null;
  product_images: { url: string; position: number }[];
};

const NEW_DAYS = 30;

/** Un seul badge par carte, par priorité : Promo, puis Nouveau (moins de 30 jours ou forcé), puis Top vente (plus vendus ou forcé). */
export function isFresh(p: { isNew: boolean; createdAt: string }, now = Date.now()) {
  return p.isNew || now - new Date(p.createdAt).getTime() < NEW_DAYS * 86_400_000;
}

export function pickBadge(p: { promoPercent: number; isNew: boolean; isTop: boolean; createdAt: string }, topIds: Set<string>, id: string, now = Date.now()): Badge | null {
  if (p.promoPercent > 0) return "promo";
  if (isFresh(p, now)) return "new";
  if (p.isTop || topIds.has(id)) return "top";
  return null;
}

function toCard(r: Row, locale: Locale, topIds = new Set<string>(), counts = new Map<string, number>()): ProductCard {
  const base = { promoPercent: r.promo_percent, isNew: r.is_new, isTop: r.is_top, createdAt: r.created_at };
  return {
    ...base,
    badge: pickBadge(base, topIds, r.id),
    fresh: isFresh(base),
    testimonials: counts.get(r.id) ?? 0,
    position: r.position,
    id: r.id,
    slug: r.slug,
    name: locale === "en" ? r.name_en : r.name_fr,
    priceFcfa: r.sale_price_fcfa,
    basePriceFcfa: r.price_fcfa,
    images: [...r.product_images].sort((a, b) => a.position - b.position).map((i) => i.url),
    spaceId: r.category_id,
  };
}

const COLS = "id, slug, name_fr, name_en, desc_fr, desc_en, price_fcfa, sale_price_fcfa, promo_percent, is_new, is_top, created_at, position, category_id, product_images(url, position)";

/** Nombre de témoignages validés par produit. */
async function testimonialCounts(): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("testimonial_counts");
  return new Map(((data ?? []) as { product_id: string; n: number }[]).map((r) => [r.product_id, Number(r.n)]));
}

/** Les 4 plus vendus (commandes payées), pour le badge « Top vente ». */
async function topSellerIds(): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("best_sellers", { n: 4 });
  return new Set(((data ?? []) as { product_id: string }[]).map((r) => r.product_id));
}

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
  const [{ data, error }, top, counts] = await Promise.all([q.order("position").order("name_fr"), topSellerIds(), testimonialCounts()]);
  if (error) throw error;
  return (data as Row[]).map((r) => toCard(r, locale, top, counts));
}

export async function getProduct(slug: string, locale: Locale): Promise<ProductDetail | null> {
  const supabase = await createClient();
  const [{ data }, top] = await Promise.all([supabase.from("products").select(COLS).eq("slug", slug).eq("active", true).maybeSingle(), topSellerIds()]);
  if (!data) return null;
  const r = data as Row;
  return { ...toCard(r, locale, top), description: locale === "en" ? r.desc_en : r.desc_fr };
}

/** Phrase du bandeau d'annonce, modifiable par le gérant dans Réglages. */
export async function getAnnouncement(locale: Locale): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("announcement_fr, announcement_en").maybeSingle();
  return ((locale === "en" ? data?.announcement_en : data?.announcement_fr) ?? "").trim();
}

export type Featured = ProductCard & { description: string };

/** Produit de la grande bannière : celui choisi par le gérant, sinon la plus grosse promo, sinon aucun. */
export async function getFeatured(locale: Locale, products: ProductCard[]): Promise<Featured | null> {
  const supabase = await createClient();
  const { data: s } = await supabase.from("settings").select("featured_product_id").maybeSingle();
  const chosen = products.find((p) => p.id === s?.featured_product_id)
    ?? [...products].filter((p) => p.promoPercent > 0).sort((a, b) => b.promoPercent - a.promoPercent || a.position - b.position)[0];
  if (!chosen) return null;
  const { data: d } = await supabase.from("products").select("desc_fr, desc_en").eq("id", chosen.id).maybeSingle();
  return { ...chosen, description: (locale === "en" ? d?.desc_en : d?.desc_fr) ?? "" };
}
