import type { ProductCard, Space } from "./queries";

export const SORTS = ["pertinence", "promos", "prix-croissant", "prix-decroissant", "nouveautes"] as const;
export type Sort = (typeof SORTS)[number];

/** Filtre lu dans l'adresse : ?filtre=promos | nouveautes | <espace>, et l'ancien ?espace=<espace>. */
export function readFilter(params: { filtre?: string | null; espace?: string | null }, spaces: Pick<Space, "slug">[]): string {
  const f = params.filtre ?? params.espace ?? "";
  if (f === "promos" || f === "nouveautes") return f;
  return spaces.some((s) => s.slug === f) ? f : "";
}

export function readSort(tri?: string | null): Sort {
  return (SORTS as readonly string[]).includes(tri ?? "") ? (tri as Sort) : "pertinence";
}

export function applyShop(products: ProductCard[], spaces: Pick<Space, "id" | "slug">[], filter: string, sort: Sort): ProductCard[] {
  const space = spaces.find((s) => s.slug === filter);
  const shown = products.filter((p) =>
    filter === "promos" ? p.basePriceFcfa > p.priceFcfa : filter === "nouveautes" ? p.fresh : space ? p.spaceId === space.id : true);
  const by: Record<Sort, (a: ProductCard, b: ProductCard) => number> = {
    pertinence: (a, b) => a.position - b.position,
    promos: (a, b) => b.promoPercent - a.promoPercent || a.position - b.position,
    "prix-croissant": (a, b) => a.priceFcfa - b.priceFcfa,
    "prix-decroissant": (a, b) => b.priceFcfa - a.priceFcfa,
    nouveautes: (a, b) => b.createdAt.localeCompare(a.createdAt),
  };
  return [...shown].sort(by[sort]);
}
