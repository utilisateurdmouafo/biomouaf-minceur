"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cart } from "@/features/panier/cart-store";
import { toast } from "@/lib/toast";
import type { ProductCard } from "./queries";

export function AddToCartButton({ product, className = "" }: { product: ProductCard; className?: string }) {
  const t = useTranslations("shop");
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      className={`btn-primary press ${className}`}
      onClick={() => {
        cart.add({ productId: product.id, slug: product.slug, name: product.name, priceFcfa: product.priceFcfa, image: product.images[0] ?? null });
        setAdded(true);
        toast(t("addedToast"));
        setTimeout(() => setAdded(false), 1200);
      }}
    >
      <span aria-live="polite">{added ? t("added") : t("addToCart")}</span>
    </button>
  );
}
