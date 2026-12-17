import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CashoutFeeSettings } from "./cashout-fee";

export type CheckoutZone = { id: string; city: string; name: string; feeFcfa: number; method: "livreur" | "agence"; boutiqueId: string; quarters: string[] };
export type CheckoutPickup = { id: string; city: string; name: string; address: string; boutiqueId: string };
export type PaymentNumbers = Record<string, { orange: string | null; mtn: string | null }>;
/** prices : prix payé actuel de chaque produit visible (le panier du navigateur peut dater d'avant une promo). */
/** stock : quantité disponible par « produit|boutique » ; boutiques : nom de chaque boutique. */
export type CheckoutData = { zones: CheckoutZone[]; pickups: CheckoutPickup[]; payment: PaymentNumbers; prices: Record<string, number>; stock: Record<string, number>; boutiques: Record<string, string>; cashout: CashoutFeeSettings };

export async function getCheckoutData(): Promise<CheckoutData> {
  const supabase = await createClient();
  const [zones, pickups, boutiques, products, stock, settings] = await Promise.all([
    supabase.from("delivery_zones").select("id, city, name, fee_fcfa, method, boutique_id, zone_quarters(quarter)").eq("active", true).order("city").order("fee_fcfa"),
    supabase.from("pickup_points").select("id, city, name, address, boutique_id").eq("active", true).not("boutique_id", "is", null).order("city").order("name"),
    supabase.from("boutiques").select("id, name, orange_money_number, mtn_money_number"),
    supabase.from("products").select("id, sale_price_fcfa").eq("active", true),
    supabase.rpc("available_stock"),
    supabase.from("settings").select("cashout_fee_mode, cashout_fee_percent, cashout_fee_min_fcfa, cashout_fee_fixed_fcfa").single(),
  ]);
  const st = settings.data;
  return {
    zones: (zones.data ?? []).map((z) => ({
      id: z.id, city: z.city, name: z.name, feeFcfa: z.fee_fcfa, method: z.method, boutiqueId: z.boutique_id,
      quarters: (z.zone_quarters as { quarter: string }[]).map((q) => q.quarter).sort((a, b) => a.localeCompare(b, "fr")),
    })),
    pickups: (pickups.data ?? []).map((p) => ({ id: p.id, city: p.city, name: p.name, address: p.address, boutiqueId: p.boutique_id! })),
    prices: Object.fromEntries((products.data ?? []).map((p) => [p.id, p.sale_price_fcfa])),
    stock: Object.fromEntries(((stock.data ?? []) as { product_id: string; boutique_id: string; qty: number }[]).map((s) => [`${s.product_id}|${s.boutique_id}`, s.qty])),
    cashout: { mode: (st?.cashout_fee_mode ?? "aucun") as CashoutFeeSettings["mode"], percent: Number(st?.cashout_fee_percent ?? 0), minFcfa: st?.cashout_fee_min_fcfa ?? 0, fixedFcfa: st?.cashout_fee_fixed_fcfa ?? 0 },
    boutiques: Object.fromEntries((boutiques.data ?? []).map((b) => [b.id, b.name])),
    payment: Object.fromEntries((boutiques.data ?? []).map((b) => [b.id, { orange: b.orange_money_number, mtn: b.mtn_money_number }])),
  };
}
