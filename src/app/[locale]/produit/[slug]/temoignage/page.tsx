import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/config/brand";
import { requireRole } from "@/lib/auth";
import { getProduct } from "@/features/catalogue/queries";
import { testimonialAccess } from "@/features/temoignages/queries";
import { ShareTestimonialForm } from "@/features/temoignages/ShareTestimonialForm";

export async function generateMetadata() {
  return { title: (await getTranslations("testimonials"))("formTitle") };
}

export default async function ShareTestimonialPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client"], `/produit/${slug}/temoignage`);
  const product = await getProduct(slug, locale);
  if (!product) notFound();
  const { canShare } = await testimonialAccess(product.id);
  if (!canShare) return redirect({ href: `/produit/${slug}`, locale });
  const t = await getTranslations("testimonials");
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="font-serif text-2xl font-semibold text-primary">{t("formTitle")}</h1>
      <p className="text-sm text-ink/70">{product.name} · {t("formIntro")}</p>
      <ShareTestimonialForm productId={product.id} slug={slug} userId={profile.id} defaultName={initials(profile.full_name)} />
    </div>
  );
}

/** « Aïcha Mballa » → « Aïcha M. » : prénom et initiale, par défaut. */
function initials(name: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
