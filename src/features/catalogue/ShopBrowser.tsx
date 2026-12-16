"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ProductGrid } from "./ProductGrid";
import { applyShop, readFilter, readSort, SORTS, type Sort } from "./shop-filter";
import type { ProductCard, Space } from "./queries";

/** Section boutique dans une grande carte : titre et nombre d'articles, filtres en pastilles, « Trier par », grille.
 * Le filtre et le tri restent dans l'adresse (?filtre=promos&tri=prix-croissant) pour partager le lien. */
export function ShopBrowser({ spaces, products, initialFilter, initialSort, heading = "h2" }: {
  spaces: Space[]; products: ProductCard[]; initialFilter: string; initialSort: Sort; heading?: "h1" | "h2";
}) {
  const t = useTranslations("home");
  const [filter, setFilter] = useState(initialFilter);
  const [sort, setSort] = useState<Sort>(initialSort);

  // Lien du menu vers la même page avec un autre filtre (?filtre=sante) : on suit l'adresse
  useEffect(() => { setFilter(initialFilter); }, [initialFilter]);
  useEffect(() => { setSort(initialSort); }, [initialSort]);

  useEffect(() => {
    const onPop = () => {
      const q = new URLSearchParams(location.search);
      setFilter(readFilter({ filtre: q.get("filtre"), espace: q.get("espace") }, spaces));
      setSort(readSort(q.get("tri")));
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, [spaces]);

  const urlWith = (f: string, s: Sort) => {
    const url = new URL(location.href);
    url.searchParams.delete("espace");
    if (f) url.searchParams.set("filtre", f); else url.searchParams.delete("filtre");
    if (s !== "pertinence") url.searchParams.set("tri", s); else url.searchParams.delete("tri");
    return url;
  };
  const href = (f: string) => {
    const q = new URLSearchParams();
    if (f) q.set("filtre", f);
    if (sort !== "pertinence") q.set("tri", sort);
    return q.size ? `?${q}` : "?";
  };
  const choose = (f: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setFilter(f);
    history.pushState(null, "", urlWith(f, sort));
  };
  const onSort = (s: Sort) => {
    setSort(s);
    history.replaceState(null, "", urlWith(filter, s));
  };

  const shown = applyShop(products, spaces, filter, sort);
  const promoCount = products.filter((p) => p.basePriceFcfa > p.priceFcfa).length;
  const space = spaces.find((s) => s.slug === filter);
  const Title = heading;
  const pills = [
    { key: "", label: t("allSpaces") },
    { key: "promos", label: t("filterPromos"), count: promoCount },
    { key: "nouveautes", label: t("filterNew") },
    ...spaces.map((s) => ({ key: s.slug, label: s.name })),
  ];
  const sortLabels: Record<Sort, string> = {
    pertinence: t("sortRelevance"), promos: t("sortPromos"), "prix-croissant": t("sortPriceAsc"), "prix-decroissant": t("sortPriceDesc"), nouveautes: t("sortNew"),
  };

  return (
    <section className="space-y-3 rounded-3xl bg-[#f3f6ee] p-3 ring-1 ring-primary/10 sm:p-5" data-testid="shop-section" data-filter={filter || "tous"}>
      <div className="flex items-baseline justify-between gap-3">
        <Title className="font-serif text-xl font-semibold text-primary sm:text-2xl">{t("products")}</Title>
        <span className="shrink-0 text-sm text-ink/60" data-testid="shop-count">{t("articles", { count: shown.length })}</span>
      </div>

      <nav aria-label={t("filters")} data-scroll-x className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {pills.map((p) => {
          const active = filter === p.key;
          return (
            <a
              key={p.key || "tous"}
              href={href(p.key)}
              onClick={choose(p.key)}
              aria-current={active ? "page" : undefined}
              data-testid="shop-filter"
              data-filter={p.key || "tous"}
              className={`chip ${active ? "border-primary bg-primary text-white" : "border-primary/30 bg-white text-primary hover:bg-primary/5"}`}
            >
              {p.label}
              {!!p.count && (
                <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5 ${active ? "bg-white text-primary" : "bg-accent text-white"}`}>{p.count}</span>
              )}
            </a>
          );
        })}
      </nav>

      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm text-ink/70">{space?.description}</p>
        <label className="flex shrink-0 items-center gap-2 text-sm text-ink/70">
          <span className="whitespace-nowrap">{t("sortBy")}</span>
          <select
            value={sort}
            onChange={(e) => onSort(e.target.value as Sort)}
            data-testid="shop-sort"
            className="min-h-9 rounded-full border border-black/10 bg-white py-1 pl-3 pr-8 text-sm font-medium text-ink outline-none focus:ring-2 focus:ring-primary/30"
          >
            {SORTS.map((s) => <option key={s} value={s}>{sortLabels[s]}</option>)}
          </select>
        </label>
      </div>

      <div key={`${filter}-${sort}`} className="fade-in">
        <ProductGrid products={shown} empty={t("emptyFilter")} />
      </div>
    </section>
  );
}
