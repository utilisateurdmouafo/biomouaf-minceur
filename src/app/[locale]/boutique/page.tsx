import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/brand";
import { getProducts, getSpaces } from "@/features/catalogue/queries";
import { ShopBrowser } from "@/features/catalogue/ShopBrowser";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("shop") };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ espace?: string }> }) {
  const { locale } = await params;
  const { espace } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [spaces, products] = await Promise.all([getSpaces(locale), getProducts(locale)]);
  return <ShopBrowser spaces={spaces} products={products} initial={espace} allLabel={t("allSpaces")} title={t("products")} />;
}
