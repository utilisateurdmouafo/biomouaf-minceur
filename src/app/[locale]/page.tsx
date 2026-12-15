import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand, type Locale } from "@/config/brand";
import { getProducts } from "@/features/catalogue/queries";
import { ProductGrid } from "@/features/catalogue/ProductGrid";

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const products = await getProducts(locale);
  return (
    <div className="space-y-4">
      <section className="card flex items-center gap-3 p-3" data-testid="banner">
        <Image src={brand.logo} alt={brand.name} width={52} height={52} priority className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs text-ink/80 sm:text-sm">{t("tagline")}</p>
          <div className="flex flex-wrap gap-1.5">
            <Link href="/rendez-vous" className="btn-primary min-h-9 flex-1 basis-32 px-3 text-xs">{t("bookAppointment")}</Link>
            <Link href="/devis" className="btn-outline min-h-9 flex-1 basis-32 px-3 text-xs">{t("requestQuote")}</Link>
          </div>
        </div>
      </section>
      <h2 className="sr-only">{t("products")}</h2>
      <ProductGrid products={products} />
    </div>
  );
}
