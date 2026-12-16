import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublishedTestimonials, testimonialAccess } from "./queries";
import { BeforeAfter } from "./BeforeAfter";

/** « Leurs résultats » sur la fiche : seulement de vrais témoignages validés ; rien du tout s'il n'y en a pas.
 * Le bouton « Partager mon témoignage » s'affiche pour une cliente qui a acheté le produit. */
export async function TestimonialsSection({ productId, slug }: { productId: string; slug: string }) {
  const access = await testimonialAccess(productId);
  if (!access.allowed) return null;
  const items = await getPublishedTestimonials(productId);
  const t = await getTranslations("testimonials");
  const format = await getFormatter();
  const share = access.canShare && (
    <Link href={`/produit/${slug}/temoignage`} className="btn-outline min-h-10 w-full sm:w-auto" data-testid="share-testimonial">{t("share")}</Link>
  );
  if (items.length === 0) return share ? <div className="md:col-span-2">{share}</div> : null;
  return (
    <section className="space-y-3 md:col-span-2" data-testid="testimonials">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold text-primary">{t("title")}</h2>
        {share}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((x) => (
          <li key={x.id} className="card relative space-y-2 p-3" data-testid="testimonial" data-example={x.isExample || undefined}>
            {x.isExample && <p className="rounded-lg bg-red-700 px-2 py-1 text-center text-xs font-bold uppercase tracking-wide text-white" data-testid="example-ribbon">{t("exampleRibbon")}</p>}
            {x.before && x.after && <BeforeAfter before={x.before} after={x.after} labels={{ before: t("before"), after: t("after"), compare: t("compare") }} />}
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <p className="font-semibold">{x.displayName}{x.city ? <span className="font-normal text-ink/60"> · {x.city}</span> : null}</p>
              <time className="text-xs text-ink/50" dateTime={x.createdAt}>{format.dateTime(new Date(x.createdAt), { day: "numeric", month: "short", year: "numeric" })}</time>
            </div>
            <p className="text-xs font-medium text-primary">{t("usedFor", { duration: x.duration })}</p>
            <p className="text-sm leading-relaxed text-ink/85">{x.body}</p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink/60" data-testid="testimonials-disclaimer">{t("disclaimer")}</p>
    </section>
  );
}
