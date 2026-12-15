"use client";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PriceTag, ProductBadges } from "./PriceTag";
import { Gallery } from "./Gallery";
import { AddToCartButton } from "./AddToCartButton";
import type { ProductCard } from "./queries";

export function ProductGrid({ products }: { products: ProductCard[] }) {
  const t = useTranslations("home");
  if (products.length === 0) return <p className="text-sm text-ink/70">{t("empty")}</p>;
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id} className="card card-lift flex min-w-0 flex-col overflow-hidden p-1.5" data-flush data-testid="product-card">
          <Link href={`/produit/${p.slug}`} className="relative block min-w-0" draggable={false}>
            <ProductBadges isNew={p.isNew} promoPercent={p.promoPercent} newLabel={t("badgeNew")} />
            <Gallery images={p.images} alt={p.name} sizes="(max-width: 640px) 50vw, 25vw" priority={i < 4} />
            <h3 className="mt-1.5 line-clamp-2 px-0.5 text-sm font-medium leading-snug">{p.name}</h3>
          </Link>
          <PriceTag price={p.priceFcfa} base={p.basePriceFcfa} className="mt-auto px-0.5 pt-1" />
          <AddToCartButton product={p} className="mt-1.5 min-h-9 w-full px-2 text-xs" />
        </li>
      ))}
    </ul>
  );
}
