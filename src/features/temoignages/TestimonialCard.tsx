import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BeforeAfter } from "./BeforeAfter";
import type { Testimonial } from "./queries";

/** Une carte de témoignage : avant/après, prénom, ville, durée, texte ; lien vers le produit si demandé. */
export async function TestimonialCard({ x, showProduct = false, className = "" }: { x: Testimonial; showProduct?: boolean; className?: string }) {
  const t = await getTranslations("testimonials");
  const format = await getFormatter();
  return (
    <li className={`card relative space-y-2 p-3 ${className}`} data-testid="testimonial" data-example={x.isExample || undefined}>
      {x.isExample && <p className="rounded-lg bg-red-700 px-2 py-1 text-center text-xs font-bold uppercase tracking-wide text-white" data-testid="example-ribbon">{t("exampleRibbon")}</p>}
      {x.before && x.after && <BeforeAfter before={x.before} after={x.after} labels={{ before: t("before"), after: t("after"), compare: t("compare") }} />}
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
        <p className="font-semibold">{x.displayName}{x.city ? <span className="font-normal text-ink/60"> · {x.city}</span> : null}</p>
        <time className="text-xs text-ink/50" dateTime={x.createdAt}>{format.dateTime(new Date(x.createdAt), { day: "numeric", month: "short", year: "numeric" })}</time>
      </div>
      <p className="text-xs font-medium text-primary">{t("usedFor", { duration: x.duration })}</p>
      <p className="text-sm leading-relaxed text-ink/85">{x.body}</p>
      {showProduct && x.productSlug && x.productName && (
        <Link href={`/produit/${x.productSlug}`} className="inline-flex min-h-10 items-center text-sm font-semibold text-primary underline" data-testid="testimonial-product-link">{x.productName}</Link>
      )}
    </li>
  );
}
