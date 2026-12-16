import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublicTestimonials } from "@/features/temoignages/queries";
import { TestimonialCard } from "@/features/temoignages/TestimonialCard";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "testimonials" });
  return { title: t("pageTitle") };
}

export default async function TestimonialsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("testimonials");
  const items = await getPublicTestimonials(locale);
  const real = items.filter((x) => !x.isExample).length;
  return (
    <div className="space-y-4" data-testid="testimonials-page">
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-semibold text-primary">{t("title")}</h1>
        <p className="text-sm text-ink/75">{t("pageIntro")}</p>
        {real > 0 && <p className="text-xs font-medium text-ink/60">{t("count", { n: real })}</p>}
      </div>
      {items.length === 0 ? (
        <div className="card space-y-3 p-4 text-sm" data-testid="testimonials-empty">
          <p>{t("pageEmpty")}</p>
          <Link href="/boutique" className="btn-primary min-h-10 px-4">{t("pageShop")}</Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((x) => <TestimonialCard key={x.id} x={x} showProduct />)}
        </ul>
      )}
      <p className="text-xs text-ink/60" data-testid="testimonials-disclaimer">{t("disclaimer")}</p>
      <div className="card space-y-2 p-4 text-sm">
        <p className="font-semibold text-primary">{t("pageShareTitle")}</p>
        <p className="text-ink/75">{t("pageShareHint")}</p>
      </div>
    </div>
  );
}
