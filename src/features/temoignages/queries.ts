import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";

export type Testimonial = {
  id: string; productId: string; displayName: string; city: string; duration: string; body: string;
  privacy: "entiere" | "visage_floute" | "corps"; status: "en_attente" | "valide" | "refuse";
  createdAt: string; consentAt: string; before: string | null; after: string | null; productName?: string; productSlug?: string; isExample: boolean;
};

type Row = {
  id: string; product_id: string; display_name: string; city: string; duration: string; body: string; privacy: Testimonial["privacy"];
  status: Testimonial["status"]; created_at: string; consent_at: string; before_path: string; after_path: string; is_example: boolean; products?: { name_fr: string; name_en?: string | null; slug?: string } | null;
};

const COLS = "id, product_id, display_name, city, duration, body, privacy, status, created_at, consent_at, before_path, after_path, is_example";

/** Photos d'un espace privé : liens signés valables 1 h, que la base n'accorde que pour un témoignage validé (ou à la modération). */
async function withPhotos(rows: Row[], locale = "fr"): Promise<Testimonial[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  // les exemples utilisent des illustrations publiques du site (/demo/…), les vraies photos un lien signé
  const paths = rows.filter((r) => !r.is_example).flatMap((r) => [r.before_path, r.after_path]);
  const { data } = paths.length ? await supabase.storage.from("temoignages").createSignedUrls(paths, 3600) : { data: [] };
  const url = new Map((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl] as [string, string]));
  rows.filter((r) => r.is_example).forEach((r) => { url.set(r.before_path, r.before_path); url.set(r.after_path, r.after_path); });
  return rows.map((r) => ({
    id: r.id, productId: r.product_id, displayName: r.display_name, city: r.city, duration: r.duration, body: r.body, privacy: r.privacy,
    status: r.status, createdAt: r.created_at, consentAt: r.consent_at, before: url.get(r.before_path) ?? null, after: url.get(r.after_path) ?? null,
    productName: (locale === "en" && r.products?.name_en) || r.products?.name_fr, productSlug: r.products?.slug, isExample: r.is_example,
  }));
}

/** Témoignages validés d'un produit, les plus récents d'abord. */
export async function getPublishedTestimonials(productId: string): Promise<Testimonial[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("testimonials").select(COLS).eq("product_id", productId).or("status.eq.valide,is_example.eq.true").order("is_example").order("created_at", { ascending: false }).limit(30);
  return withPhotos((data ?? []) as Row[]);
}

/** Page publique « Leurs résultats » : tous les témoignages validés (et les exemples si l'interrupteur est allumé), vrais d'abord. */
export async function getPublicTestimonials(locale: string, limit = 60): Promise<Testimonial[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("testimonials").select(`${COLS}, products(name_fr, name_en, slug)`).or("status.eq.valide,is_example.eq.true").order("is_example").order("created_at", { ascending: false }).limit(limit);
  return withPhotos((data ?? []) as unknown as Row[], locale);
}

/** Tous les témoignages, pour la modération (la base ne les montre qu'au gérant et à la diététicienne principale). */
export async function getAllTestimonials(): Promise<Testimonial[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("testimonials").select(`${COLS}, products(name_fr)`).order("created_at", { ascending: false }).limit(200);
  return withPhotos((data ?? []) as unknown as Row[]);
}

/** Le produit accepte-t-il les témoignages, et la personne connectée peut-elle en écrire un (cliente qui l'a acheté) ? */
export async function testimonialAccess(productId: string): Promise<{ allowed: boolean; canShare: boolean }> {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("testimonials_allowed", { p_product: productId });
  if (!allowed) return { allowed: false, canShare: false };
  const profile = await getProfile();
  if (profile?.role !== "client") return { allowed: true, canShare: false };
  const { data: bought } = await supabase.rpc("has_bought", { p_product: productId });
  return { allowed: true, canShare: !!bought };
}
