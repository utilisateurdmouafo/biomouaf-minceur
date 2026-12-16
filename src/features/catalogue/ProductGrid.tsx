"use client";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PriceTag, ProductBadge } from "./PriceTag";
import { Gallery } from "./Gallery";
import { AddToCartButton } from "./AddToCartButton";
import type { ProductCard } from "./queries";

export function ProductGrid({ products, empty }: { products: ProductCard[]; empty?: string }) {
  const t = useTranslations("home");
  const tt = useTranslations("testimonials");
  if (products.length === 0) return <p className="py-6 text-center text-sm text-ink/70" data-testid="grid-empty">{empty ?? t("empty")}</p>;
  return (
    <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-[18px] lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id} className="card-lift flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-primary/10 bg-white" data-flush data-testid="product-card">
          <Link href={`/produit/${p.slug}`} className="relative block min-w-0" draggable={false}>
            <ProductBadge badge={p.badge} promoPercent={p.promoPercent} labels={{ new: t("badgeNew"), top: t("badgeTop") }} />
            <Gallery images={p.images} alt={p.name} sizes="(max-width: 640px) 50vw, 25vw" priority={i < 4} flush />
            <h3 className="mt-1.5 line-clamp-2 px-3 font-serif text-[16px] sm:px-3.5 sm:text-[17px] font-medium leading-[1.25] tracking-[-0.01em] text-ink">{p.name}</h3>
            {p.testimonials > 0 && (
              <p className="mt-1 flex items-center gap-1 px-3 text-xs font-medium text-primary sm:px-3.5" data-testid="testimonial-count">
                <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21.1l1.5-7L2 9.3l7-.8Z" /></svg>
                {tt("count", { n: p.testimonials })}
              </p>
            )}
          </Link>
          <div className="mt-auto px-3 pb-3 pt-1 sm:px-3.5 sm:pb-3.5">
            <PriceTag price={p.priceFcfa} base={p.basePriceFcfa} />
            <AddToCartButton product={p} compact className="mt-2 min-h-10 w-full gap-1.5 px-2 text-sm" />
          </div>
        </li>
      ))}
    </ul>
  );
}
