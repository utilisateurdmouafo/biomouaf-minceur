import "server-only";
import { createClient } from "@/lib/supabase/server";

export type CheckoutZone = { id: string; city: string; name: string; feeFcfa: number; method: "livreur" | "agence"; boutiqueId: string; quarters: string[] };
export type CheckoutPickup = { id: string; city: string; name: string; address: string; boutiqueId: string };
export type PaymentNumbers = Record<string, { orange: string | null; mtn: string | null }>;
export type CheckoutData = { zones: CheckoutZone[]; pickups: CheckoutPickup[]; payment: PaymentNumbers };

export async function getCheckoutData(): Promise<CheckoutData> {
  const supabase = await createClient();
  const [zones, pickups, boutiques] = await Promise.all([
    supabase.from("delivery_zones").select("id, city, name, fee_fcfa, method, boutique_id, zone_quarters(quarter)").eq("active", true).order("city").order("fee_fcfa"),
    supabase.from("pickup_points").select("id, city, name, address, boutique_id").eq("active", true).not("boutique_id", "is", null).order("city").order("name"),
    supabase.from("boutiques").select("id, orange_money_number, mtn_money_number"),
  ]);
  return {
    zones: (zones.data ?? []).map((z) => ({
      id: z.id, city: z.city, name: z.name, feeFcfa: z.fee_fcfa, method: z.method, boutiqueId: z.boutique_id,
      quarters: (z.zone_quarters as { quarter: string }[]).map((q) => q.quarter).sort((a, b) => a.localeCompare(b, "fr")),
    })),
    pickups: (pickups.data ?? []).map((p) => ({ id: p.id, city: p.city, name: p.name, address: p.address, boutiqueId: p.boutique_id! })),
    payment: Object.fromEntries((boutiques.data ?? []).map((b) => [b.id, { orange: b.orange_money_number, mtn: b.mtn_money_number }])),
  };
}
