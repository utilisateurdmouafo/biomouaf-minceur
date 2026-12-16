"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cart } from "@/features/panier/cart-store";
import { toast } from "@/lib/toast";
import type { ProductCard } from "./queries";

export function AddToCartButton({ product, className = "", compact = false }: { product: ProductCard; className?: string; compact?: boolean }) {
  const t = useTranslations("shop");
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      className={`btn-primary press ${className}`}
      aria-label={compact ? t("addToCart") : undefined}
      onClick={() => {
        cart.add({ productId: product.id, slug: product.slug, name: product.name, priceFcfa: product.priceFcfa, image: product.images[0] ?? null });
        setAdded(true);
        toast(t("addedToast"));
        setTimeout(() => setAdded(false), 1200);
      }}
    >
      {compact && !added && (
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2M9 20a1 1 0 1 0 0-.01M17 20a1 1 0 1 0 0-.01" /></svg>
      )}
      <span aria-live="polite" className="whitespace-nowrap">{added ? t("added") : compact ? t("addShort") : t("addToCart")}</span>
    </button>
  );
}
