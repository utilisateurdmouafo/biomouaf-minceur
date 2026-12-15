import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand, type Locale } from "@/config/brand";
import { getProducts, getSpaces } from "@/features/catalogue/queries";
import { ProductGrid } from "@/features/catalogue/ProductGrid";

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [products, spaces] = await Promise.all([getProducts(locale), getSpaces(locale)]);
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
      {spaces.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold text-primary">{t("spaces")}</h2>
          <ul data-scroll-x className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
            {spaces.map((s) => (
              <li key={s.id} className="w-36 shrink-0 snap-start sm:w-auto">
                <Link href={{ pathname: "/boutique", query: { espace: s.slug } }} className="card card-lift press block overflow-hidden p-1.5" data-flush data-testid="space-card">
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-leaf/15">
                    {s.image
                      ? <Image src={s.image} alt="" fill sizes="(max-width: 640px) 144px, 20vw" className="object-cover" />
                      : <Image src={brand.logo} alt="" fill sizes="144px" className="object-contain p-6 opacity-80" />}
                  </div>
                  <p className="mt-1.5 line-clamp-2 px-0.5 text-sm font-semibold leading-snug text-primary">{s.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="font-bold text-primary">{t("products")}</h2>
      <ProductGrid products={products} />
    </div>
  );
}
