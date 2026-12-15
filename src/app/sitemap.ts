import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { brand } from "@/config/brand";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export const revalidate = 3600;

const PAGES = ["", "/boutique", "/rendez-vous", "/devis", "/conditions", "/confidentialite"];

/** Plan du site pour les moteurs de recherche, toujours sur le domaine public. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = `https://${brand.domain}`;
  const url = (path: string, locale: string) => `${base}${locale === brand.defaultLocale ? "" : `/${locale}`}${path}` || base;
  const entry = (path: string) => ({
    url: url(path, brand.defaultLocale),
    alternates: { languages: Object.fromEntries(brand.locales.map((l) => [l, url(path, l)])) },
  });
  let slugs: string[] = [];
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
    const { data } = await supabase.from("products").select("slug").eq("active", true).order("position");
    slugs = (data ?? []).map((p) => p.slug as string);
  } catch {
    // sans base, le plan garde au moins les pages fixes
  }
  return [...PAGES.map(entry), ...slugs.map((s) => entry(`/produit/${s}`))];
}
