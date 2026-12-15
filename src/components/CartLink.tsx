"use client";
import { Link } from "@/i18n/navigation";
import { useCartCount } from "@/features/panier/cart-store";

export function CartLink({ label }: { label: string }) {
  const count = useCartCount();
  return (
    <Link href="/panier" className="relative btn min-h-9 px-2" aria-label={label} data-testid="cart-link">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 6h15l-1.5 9h-12z M6 6 5 3H2 M9 20a1 1 0 1 0 0-.01 M18 20a1 1 0 1 0 0-.01" />
      </svg>
      {count > 0 && (
        <span data-testid="cart-count" className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] leading-5 text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
