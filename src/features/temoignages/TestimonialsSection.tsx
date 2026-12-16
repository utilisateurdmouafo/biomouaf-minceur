import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedTestimonials, testimonialAccess } from "./queries";
import { TestimonialCard } from "./TestimonialCard";

/** « Leurs résultats » sur la fiche : seulement de vrais témoignages validés ; rien du tout s'il n'y en a pas.
 * Le bouton « Partager mon témoignage » s'affiche pour une cliente qui a acheté le produit. */
export async function TestimonialsSection({ productId, slug }: { productId: string; slug: string }) {
  const access = await testimonialAccess(productId);
  if (!access.allowed) return null;
  const items = await getPublishedTestimonials(productId);
  const t = await getTranslations("testimonials");
  const share = access.canShare && (
    <Link href={`/produit/${slug}/temoignage`} className="btn-outline min-h-10 w-full sm:w-auto" data-testid="share-testimonial">{t("share")}</Link>
  );
  if (items.length === 0)
    return (
      <section className="card space-y-2 p-4 md:col-span-2" data-testid="product-testimonials-empty">
        <h2 className="font-serif text-xl font-semibold text-primary">{t("title")}</h2>
        <p className="text-sm text-ink/70">{t("productEmpty")}</p>
        <div className="flex flex-wrap gap-2">
          {share}
          <Link href="/temoignages" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary underline">{t("homeAll")}</Link>
        </div>
      </section>
    );
  return (
    <section className="space-y-3 md:col-span-2" data-testid="testimonials">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold text-primary">{t("title")}</h2>
        {share}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((x) => <TestimonialCard key={x.id} x={x} />)}
      </ul>
      <p className="text-xs text-ink/60" data-testid="testimonials-disclaimer">{t("disclaimer")}</p>
    </section>
  );
}
