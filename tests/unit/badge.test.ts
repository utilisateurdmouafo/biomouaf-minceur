import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
import { pickBadge } from "@/features/catalogue/queries";

const now = Date.parse("2026-12-15T12:00:00Z");
const old = "2026-10-01T00:00:00Z";
const recent = "2026-12-01T00:00:00Z";
const p = (o: Partial<{ promoPercent: number; isNew: boolean; isTop: boolean; createdAt: string }>) => ({ promoPercent: 0, isNew: false, isTop: false, createdAt: old, ...o });

describe("pickBadge : un seul badge, Promo > Nouveau > Top vente", () => {
  it("promo d'abord, même si le produit est nouveau et très vendu", () => {
    expect(pickBadge(p({ promoPercent: 20, createdAt: recent, isTop: true }), new Set(["x"]), "x", now)).toBe("promo");
  });
  it("nouveau pendant 30 jours, ou forcé par le gérant", () => {
    expect(pickBadge(p({ createdAt: recent }), new Set(["x"]), "x", now)).toBe("new");
    expect(pickBadge(p({ isNew: true }), new Set(), "x", now)).toBe("new");
    expect(pickBadge(p({ createdAt: "2026-11-10T00:00:00Z" }), new Set(), "x", now)).toBeNull();
  });
  it("top vente : parmi les plus vendus, ou forcé", () => {
    expect(pickBadge(p({}), new Set(["x"]), "x", now)).toBe("top");
    expect(pickBadge(p({ isTop: true }), new Set(), "x", now)).toBe("top");
    expect(pickBadge(p({}), new Set(["y"]), "x", now)).toBeNull();
  });
});
