import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand, type Locale } from "@/config/brand";
import { getFeatured, getProducts, getSpaces } from "@/features/catalogue/queries";
import { ShopBrowser } from "@/features/catalogue/ShopBrowser";
import { readFilter, readSort } from "@/features/catalogue/shop-filter";
import { formatFcfa } from "@/lib/money";
import { getPublicTestimonials } from "@/features/temoignages/queries";
import { TestimonialCard } from "@/features/temoignages/TestimonialCard";

export default async function HomePage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>; searchParams: Promise<{ filtre?: string; tri?: string }>;
}) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tt = await getTranslations("testimonials");
  const [products, spaces, testimonials] = await Promise.all([getProducts(locale), getSpaces(locale), getPublicTestimonials(locale, 2)]);
  const featured = await getFeatured(locale, products);
  const trust = [
    { text: t("trustDelivery"), icon: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01" /> },
    { text: t("trustDietitian"), icon: <path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM5 21a7 7 0 0 1 14 0M16 14l2 2 4-4" /> },
    { text: t("trustPayment"), icon: <path d="M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM11 18h2" /> },
  ];

  return (
    <div className="space-y-5">
      {featured ? (
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#13853a] to-[#5a9a14] p-3 text-white shadow-[0_14px_34px_rgba(10,122,42,0.25)] sm:p-5" data-testid="banner">
          <div className="flex items-center gap-3 sm:gap-6">
            <Link href={`/produit/${featured.slug}`} className="relative aspect-square w-[38%] max-w-56 shrink-0 overflow-hidden rounded-2xl bg-white p-1.5 shadow-sm" tabIndex={-1} aria-hidden>
              {featured.images[0]
                ? <Image src={featured.images[0]} alt="" fill sizes="(max-width: 640px) 40vw, 224px" priority className="rounded-xl object-cover p-1" />
                : <Image src={brand.logo} alt="" fill sizes="160px" className="object-contain p-4" />}
            </Link>
            <div className="min-w-0 flex-1 space-y-1 sm:space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80 sm:text-xs" data-testid="banner-kicker">
                {featured.promoPercent > 0 ? t("onSale") : t("spotlight")}
              </p>
              <h2 className="line-clamp-2 font-serif text-lg font-semibold leading-tight sm:text-3xl">{featured.name}</h2>
              <p className="line-clamp-2 text-xs text-white/85 sm:text-sm">{featured.description.replace(/\s*\*\s+/g, " · ").replace(/^ · /, "")}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/15 pt-3">
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span className="text-lg font-bold sm:text-2xl">{formatFcfa(featured.priceFcfa)}</span>
              {featured.basePriceFcfa > featured.priceFcfa && <s className="text-xs text-white/70 sm:text-sm">{formatFcfa(featured.basePriceFcfa)}</s>}
            </p>
            <Link href={`/produit/${featured.slug}`} className="btn min-h-10 shrink-0 bg-white px-5 text-primary hover:bg-white/90" data-testid="banner-cta">
              {t("discover")}
            </Link>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#5a9a14] p-5 text-white sm:p-8" data-testid="banner">
          <Image src={brand.logo} alt="" width={160} height={160} className="absolute right-0 -top-6 opacity-20" aria-hidden />
          <p className="max-w-md font-serif text-2xl font-semibold leading-tight sm:text-4xl">{t("heroTitle")}</p>
          <p className="mt-1 max-w-md text-sm text-white/85">{t("tagline")}</p>
          <Link href="/boutique" className="btn mt-4 min-h-10 bg-white px-5 text-primary hover:bg-white/90" data-testid="banner-cta">{t("seeProducts")}</Link>
        </section>
      )}

      {spaces.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-primary">{t("spaces")}</h2>
          <ul data-scroll-x className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
            {spaces.map((s) => (
              <li key={s.id} className="w-36 shrink-0 snap-start sm:w-auto">
                <Link href={{ pathname: "/boutique", query: { filtre: s.slug } }} className="card card-lift press block overflow-hidden p-1.5" data-flush data-testid="space-card">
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

      <ShopBrowser spaces={spaces} products={products} initialFilter={readFilter(q, spaces)} initialSort={readSort(q.tri)} />

      {testimonials.length > 0 && (
        <section className="rounded-3xl bg-primary/5 p-3 sm:grid sm:grid-cols-3 sm:gap-4 sm:p-5" data-testid="home-testimonials">
          <div className="mb-3 space-y-2 sm:mb-0 sm:self-center sm:pr-2">
            <h2 className="font-serif text-xl font-semibold text-primary sm:text-2xl">{tt("homeTitle")}</h2>
            <p className="text-sm leading-relaxed text-ink/75">{tt("homeIntro")}</p>
            <Link href="/temoignages" className="btn-outline inline-flex min-h-10 px-4 text-sm" data-testid="home-testimonials-all">{tt("homeAll")}</Link>
          </div>
          <ul data-scroll-x className={`-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 sm:col-span-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${testimonials.length > 1 ? "sm:grid-cols-2" : "sm:max-w-sm sm:grid-cols-1"}`}>
            {testimonials.map((x) => <TestimonialCard key={x.id} x={x} showProduct className={`shrink-0 snap-start sm:w-auto ${testimonials.length > 1 ? "w-72" : "w-full"}`} />)}
          </ul>
        </section>
      )}

      <ul className="grid grid-cols-3 gap-2 sm:gap-3" data-testid="trust">
        {trust.map((c) => (
          <li key={c.text} className="card flex flex-col items-center gap-1.5 px-2 py-2.5 text-center sm:flex-row sm:gap-3 sm:px-4 sm:py-3 sm:text-left">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{c.icon}</svg>
            </span>
            <span className="text-[11px] font-medium leading-tight text-ink/80 sm:text-sm">{c.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
