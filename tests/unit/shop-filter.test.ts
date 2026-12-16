import { describe, expect, it } from "vitest";
import { applyShop, readFilter, readSort } from "@/features/catalogue/shop-filter";
import type { ProductCard } from "@/features/catalogue/queries";

const card = (o: Partial<ProductCard>): ProductCard => ({
  id: "x", slug: "x", name: "x", priceFcfa: 1000, basePriceFcfa: 1000, promoPercent: 0, isNew: false, isTop: false, fresh: false,
  badge: null, testimonials: 0, createdAt: "2026-10-01T00:00:00Z", position: 0, images: [], spaceId: null, ...o,
});
const spaces = [{ id: "s1", slug: "minceur" }, { id: "s2", slug: "sante" }];
const list = [
  card({ id: "a", position: 1, priceFcfa: 8000, basePriceFcfa: 10000, promoPercent: 20, spaceId: "s1" }),
  card({ id: "b", position: 2, priceFcfa: 5000, basePriceFcfa: 5000, spaceId: "s2", fresh: true, createdAt: "2026-12-10T00:00:00Z" }),
  card({ id: "c", position: 3, priceFcfa: 9000, basePriceFcfa: 10000, promoPercent: 10, spaceId: "s2" }),
];
const ids = (l: ProductCard[]) => l.map((p) => p.id).join("");

describe("filtres et tri de la boutique", () => {
  it("lit le filtre de l'adresse, ancien ?espace= compris, et ignore l'inconnu", () => {
    expect(readFilter({ filtre: "promos" }, spaces)).toBe("promos");
    expect(readFilter({ espace: "sante" }, spaces)).toBe("sante");
    expect(readFilter({ filtre: "pirate" }, spaces)).toBe("");
    expect(readSort("prix-croissant")).toBe("prix-croissant");
    expect(readSort("n'importe")).toBe("pertinence");
  });
  it("Promos ne garde que les prix barrés ; Nouveautés les produits récents ; un espace ses produits", () => {
    expect(ids(applyShop(list, spaces, "promos", "pertinence"))).toBe("ac");
    expect(ids(applyShop(list, spaces, "nouveautes", "pertinence"))).toBe("b");
    expect(ids(applyShop(list, spaces, "sante", "pertinence"))).toBe("bc");
    expect(ids(applyShop(list, spaces, "", "pertinence"))).toBe("abc");
  });
  it("trie par promo, par prix et par nouveauté", () => {
    expect(ids(applyShop(list, spaces, "", "promos"))).toBe("acb");
    expect(ids(applyShop(list, spaces, "", "prix-croissant"))).toBe("bac");
    expect(ids(applyShop(list, spaces, "", "prix-decroissant"))).toBe("cab");
    expect(ids(applyShop(list, spaces, "", "nouveautes"))).toBe("bac");
  });
});
