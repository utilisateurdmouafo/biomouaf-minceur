import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/brand";
import { getProducts, getSpaces } from "@/features/catalogue/queries";
import { ProductGrid } from "@/features/catalogue/ProductGrid";
import { SpaceTabs } from "@/features/catalogue/SpaceTabs";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("shop") };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ espace?: string }> }) {
  const { locale } = await params;
  const { espace } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const spaces = await getSpaces(locale);
  const space = spaces.find((s) => s.slug === espace);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-primary">{space?.name ?? t("products")}</h1>
      <SpaceTabs spaces={spaces} current={space?.slug} allLabel={t("allSpaces")} />
      {space?.description && <p className="text-sm text-ink/70">{space.description}</p>}
      <ProductGrid products={await getProducts(locale, space?.id)} />
    </div>
  );
}
