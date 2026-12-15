import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/config/brand";
import { getProducts } from "@/features/catalogue/queries";
import { ProductGrid } from "@/features/catalogue/ProductGrid";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("shop") };
}

export default async function ShopPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-primary">{t("products")}</h1>
      <ProductGrid products={await getProducts(locale)} />
    </div>
  );
}
