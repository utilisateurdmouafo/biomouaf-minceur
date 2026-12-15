"use client";
import { useEffect, useState } from "react";
import { ProductGrid } from "./ProductGrid";
import type { ProductCard, Space } from "./queries";

/** Boutique : le changement d'espace se fait sur place, sans recharger la page (l'adresse suit pour le partage). */
export function ShopBrowser({ spaces, products, initial, allLabel, title }: {
  spaces: Space[]; products: ProductCard[]; initial?: string; allLabel: string; title: string;
}) {
  const [current, setCurrent] = useState<string | undefined>(initial);
  const space = spaces.find((s) => s.slug === current);
  useEffect(() => {
    const onPop = () => setCurrent(new URLSearchParams(location.search).get("espace") ?? undefined);
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  const choose = (slug?: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setCurrent(slug);
    const url = new URL(location.href);
    if (slug) url.searchParams.set("espace", slug); else url.searchParams.delete("espace");
    history.pushState(null, "", url);
  };
  const shown = space ? products.filter((p) => p.spaceId === space.id) : products;
  const tab = (active: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors duration-200 ${active ? "border-primary bg-primary text-white" : "border-primary/30 text-primary hover:bg-primary/10"}`;
  const href = (slug?: string) => (slug ? `?espace=${slug}` : "?");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-primary">{space?.name ?? title}</h1>
      <nav aria-label="Espaces" data-scroll-x className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <a href={href()} onClick={choose()} className={tab(!space)} aria-current={!space ? "page" : undefined}>{allLabel}</a>
        {spaces.map((s) => (
          <a key={s.id} href={href(s.slug)} onClick={choose(s.slug)} className={tab(current === s.slug)} aria-current={current === s.slug ? "page" : undefined}>{s.name}</a>
        ))}
      </nav>
      {space?.description && <p className="text-sm text-ink/70">{space.description}</p>}
      <div key={space?.id ?? "all"} className="fade-in">
        <ProductGrid products={shown} />
      </div>
    </div>
  );
}
