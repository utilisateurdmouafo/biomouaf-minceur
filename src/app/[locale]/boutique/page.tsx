import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/brand";
import { getProducts, getSpaces } from "@/features/catalogue/queries";
import { ShopBrowser } from "@/features/catalogue/ShopBrowser";
import { readFilter, readSort } from "@/features/catalogue/shop-filter";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  const { filtre } = await searchParams;
  return { title: filtre === "promos" ? (await getTranslations("nav"))("promos") : (await getTranslations("nav"))("shop") };
}

export default async function ShopPage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>; searchParams: Promise<{ espace?: string; filtre?: string; tri?: string }>;
}) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const [spaces, products] = await Promise.all([getSpaces(locale), getProducts(locale)]);
  return <ShopBrowser spaces={spaces} products={products} initialFilter={readFilter(q, spaces)} initialSort={readSort(q.tri)} heading="h1" />;
}
