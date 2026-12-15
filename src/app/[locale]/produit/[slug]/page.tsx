import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/config/brand";
import { formatFcfa } from "@/lib/money";
import { getProduct } from "@/features/catalogue/queries";
import { Gallery } from "@/features/catalogue/Gallery";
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
  return (
    <article className="grid gap-4 md:grid-cols-2">
      <Gallery images={product.images} alt={product.name} sizes="(max-width: 768px) 100vw, 50vw" priority />
      <div className="space-y-3">
        <Link href="/" className="text-sm text-primary underline">{t("backToShop")}</Link>
        <h1 className="text-2xl font-bold">{product.name}</h1>
        <p className="text-xl font-bold text-accent" data-testid="price">{formatFcfa(product.priceFcfa)}</p>
        <AddToCartButton product={product} className="w-full sm:w-auto" />
        <div className="whitespace-pre-line text-sm leading-relaxed text-ink/90">{product.description}</div>
        <p className="text-xs text-ink/60">{t("disclaimer")}</p>
      </div>
    </article>
  );
}
