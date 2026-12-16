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
import { getProfile } from "@/lib/auth";

export default async function HomePage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>; searchParams: Promise<{ filtre?: string; tri?: string }>;
}) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tt = await getTranslations("testimonials");
  const [products, spaces, testimonials, profile] = await Promise.all([getProducts(locale), getSpaces(locale), getPublicTestimonials(locale, 2), getProfile()]);
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const featured = await getFeatured(locale, products);
  const trust = [
    { mark: "🇨🇲", text: t("trustDelivery") },
    { mark: "🌿", text: t("trustDietitian") },
    { mark: "📱", text: t("trustPayment") },
  ];
  const sub = featured?.description.replace(/\s*\*\s+/g, " · ").replace(/^ · /, "");

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5">
      {/* Accueil façon shop.tecdaut.be : petit mot, grand titre serif avec un mot en italique coloré */}
      <section className="px-0.5 pt-1" data-testid="hello">
        <p className="text-[15px] text-ink/60" data-testid="hello-kicker">{firstName ? t("helloKickerName", { name: firstName }) : t("helloKicker")}</p>
        <h1 className="mt-1.5 font-serif text-[clamp(30px,7.5vw,46px)] font-medium leading-[1.12] tracking-[-0.015em] text-ink">
          {t.rich("helloTitle", { em: (c) => <em className="italic text-accent">{c}</em> })}
        </h1>
      </section>

      {featured ? (
        <Link
          href={`/produit/${featured.slug}`}
          className="relative grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#065a1e_0%,#0a7a2a_55%,#5a9a14_100%)] p-[18px] text-white shadow-[0_18px_40px_rgba(6,90,30,0.28)] after:pointer-events-none after:absolute after:-bottom-16 after:-right-10 after:size-56 after:rounded-full after:bg-[radial-gradient(circle,rgba(255,255,255,0.18),transparent_70%)] min-[381px]:grid-cols-[112px_minmax(0,1fr)] min-[381px]:p-[22px] md:grid-cols-[150px_minmax(0,1fr)] md:p-7"
          data-testid="banner"
        >
          <span className="relative aspect-square overflow-hidden rounded-[22px] bg-white shadow-[0_8px_20px_rgba(0,0,0,0.15)]">
            {featured.images[0]
              ? <Image src={featured.images[0]} alt="" fill sizes="150px" priority className="object-cover" />
              : <Image src={brand.logo} alt="" fill sizes="150px" className="object-contain p-4" />}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] uppercase tracking-[0.16em] opacity-85" data-testid="banner-kicker">
              {featured.promoPercent > 0 ? t("onSale") : t("spotlight")}
            </p>
            <h2 className="my-1.5 line-clamp-3 font-serif text-[clamp(22px,5.2vw,30px)] font-medium leading-[1.15] tracking-[-0.015em]">{featured.name}</h2>
            {sub && <p className="line-clamp-2 text-[15px] opacity-90">{sub}</p>}
          </div>
          <div className="col-span-full flex items-center justify-between gap-3 border-t border-white/20 pt-3.5">
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
              <span className="whitespace-nowrap font-serif text-2xl font-medium">{formatFcfa(featured.priceFcfa)}</span>
              {featured.basePriceFcfa > featured.priceFcfa && <s className="whitespace-nowrap text-[15px] opacity-70">{formatFcfa(featured.basePriceFcfa)}</s>}
            </p>
            <span className="inline-flex h-[46px] shrink-0 items-center rounded-full bg-white px-[22px] font-semibold text-primary-dark" data-testid="banner-cta">
              {t("discover")}
            </span>
          </div>
        </Link>
      ) : (
        <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#065a1e_0%,#0a7a2a_55%,#5a9a14_100%)] p-[22px] text-white shadow-[0_18px_40px_rgba(6,90,30,0.28)] md:p-8" data-testid="banner">
          <Image src={brand.logo} alt="" width={160} height={160} className="absolute -top-6 right-0 hidden opacity-20 sm:block" aria-hidden />
          <p className="max-w-md font-serif text-[clamp(24px,5.5vw,36px)] font-medium leading-tight">{t("heroTitle")}</p>
          <p className="mt-1 max-w-md text-[15px] text-white/90">{t("tagline")}</p>
          <Link href="/boutique" className="mt-4 inline-flex h-[46px] items-center rounded-full bg-white px-[22px] font-semibold text-primary-dark" data-testid="banner-cta">{t("seeProducts")}</Link>
        </section>
      )}

      {spaces.length > 0 && (
        <section className="panel">
          <h2 className="mb-3.5 font-serif text-2xl font-medium tracking-[-0.015em] text-ink">{t("spaces")}</h2>
          <ul data-scroll-x className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
            {spaces.map((s) => (
              <li key={s.id} className="w-40 shrink-0 snap-start sm:w-auto">
                <Link href={{ pathname: "/boutique", query: { filtre: s.slug } }} className="card-lift press block overflow-hidden rounded-[20px] border border-primary/10 bg-white" data-flush data-testid="space-card">
                  <div className="relative aspect-square bg-leaf/15">
                    {s.image
                      ? <Image src={s.image} alt="" fill sizes="(max-width: 640px) 160px, 20vw" className="object-cover" />
                      : <Image src={brand.logo} alt="" fill sizes="160px" className="object-contain p-6 opacity-80" />}
                  </div>
                  <p className="line-clamp-2 px-3 py-2.5 font-serif text-[17px] font-medium leading-tight text-ink">{s.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ShopBrowser spaces={spaces} products={products} initialFilter={readFilter(q, spaces)} initialSort={readSort(q.tri)} />

      {testimonials.length > 0 && (
        <section className="panel sm:grid sm:grid-cols-3 sm:gap-5" data-testid="home-testimonials">
          <div className="mb-4 space-y-2.5 sm:mb-0 sm:self-center sm:pr-2">
            <h2 className="font-serif text-2xl font-medium tracking-[-0.015em] text-ink">{tt("homeTitle")}</h2>
            <p className="text-[15px] leading-relaxed text-ink/70">{tt("homeIntro")}</p>
            <Link href="/temoignages" className="inline-flex min-h-10 items-center font-semibold text-primary" data-testid="home-testimonials-all">{tt("homeAll")} →</Link>
          </div>
          <ul data-scroll-x className={`-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:col-span-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${testimonials.length > 1 ? "sm:grid-cols-2" : "sm:max-w-sm sm:grid-cols-1"}`}>
            {testimonials.map((x) => <TestimonialCard key={x.id} x={x} showProduct className={`shrink-0 snap-start sm:w-auto ${testimonials.length > 1 ? "w-72" : "w-full"}`} />)}
          </ul>
        </section>
      )}

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3" data-testid="trust">
        {trust.map((c) => (
          <li key={c.text} className="card flex min-w-0 items-center gap-3 px-4 py-3 sm:block sm:py-3.5">
            <b className="block shrink-0 font-serif text-2xl font-medium leading-none" aria-hidden>{c.mark}</b>
            <span className="block text-[15px] leading-snug text-ink/65 sm:mt-1.5">{c.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
