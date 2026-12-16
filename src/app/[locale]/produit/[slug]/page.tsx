import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/config/brand";
import { PriceTag, ProductBadge } from "@/features/catalogue/PriceTag";
import { getProduct } from "@/features/catalogue/queries";
import { Gallery } from "@/features/catalogue/Gallery";
import { TestimonialsSection } from "@/features/temoignages/TestimonialsSection";
import { AddToCartButton } from "@/features/catalogue/AddToCartButton";

type Params = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { locale, slug } = await params;
  const p = await getProduct(slug, locale);
  return p ? { title: p.name, description: p.description.slice(0, 160) } : {};
}

export default async function ProductPage({ params }: Params) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const product = await getProduct(slug, locale);
  if (!product) notFound();
  const t = await getTranslations("shop");
  const th = await getTranslations("home");
  return (
    <article className="grid gap-5 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:items-start md:gap-8">
      <div className="relative overflow-hidden rounded-[22px] border border-primary/10 bg-white p-2 shadow-[0_8px_24px_rgba(10,122,42,0.07)]">
        <ProductBadge badge={product.badge} promoPercent={product.promoPercent} labels={{ new: th("badgeNew"), top: th("badgeTop") }} />
        <Gallery images={product.images} alt={product.name} sizes="(max-width: 768px) 100vw, 50vw" priority />
      </div>
      <div className="space-y-4">
        <Link href="/" className="inline-flex min-h-10 items-center text-[15px] font-semibold text-primary">{t("backToShop")}</Link>
        <h1 className="font-serif text-[clamp(26px,6vw,36px)] font-medium leading-[1.12] tracking-[-0.015em] text-ink">{product.name}</h1>
        <PriceTag price={product.priceFcfa} base={product.basePriceFcfa} large />
        <AddToCartButton product={product} className="min-h-[50px] w-full px-8 text-base sm:w-auto" />
        <div className="panel whitespace-pre-line text-base leading-relaxed text-ink/85">{product.description}</div>
        <p className="text-[13px] text-ink/60">{t("disclaimer")}</p>
      </div>
      <TestimonialsSection productId={product.id} slug={product.slug} />
    </article>
  );
}
