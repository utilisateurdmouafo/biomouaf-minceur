import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ShareTestimonialForm } from "@/features/temoignages/ShareTestimonialForm";

/** La modération ajoute un témoignage reçu d'une cliente : produits minceur et thés seulement (comme pour les clientes). */
export default async function AddReceivedTestimonial({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["gerant", "dieteticienne_principale"], "/pro/temoignages/ajouter");
  const t = await getTranslations("testimonials");
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id, name_fr, name_en").eq("active", true).order("position");
  const allowed = await Promise.all((data ?? []).map(async (p) => {
    const { data: ok } = await supabase.rpc("testimonials_allowed", { p_product: p.id });
    return ok ? { id: p.id, name: locale === "en" ? p.name_en || p.name_fr : p.name_fr } : null;
  }));
  const products = allowed.filter((p): p is { id: string; name: string } => !!p);
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("addReceived")}</h1>
      <p className="text-sm text-ink/70">{t("addReceivedHint")}</p>
      {products.length === 0 ? <p className="card p-4 text-sm">{t("noEligible")}</p> : (
        <ShareTestimonialForm productId="" slug="" userId={profile.id} defaultName="" products={products} />
      )}
    </div>
  );
}
