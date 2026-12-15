import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "./queries";

export const SHOP_FILTERS = {
  a_verifier: ["paiement_a_verifier"],
  a_traiter: ["payee", "preparation"],
  en_cours: ["attribuee", "en_route", "pret_a_retirer", "expediee", "paiement_refuse"],
  terminees: ["livree", "retiree", "annulee"],
} as const satisfies Record<string, OrderStatus[]>;
export type ShopFilter = keyof typeof SHOP_FILTERS;

export type ShopOrderRow = { id: string; number: number; status: OrderStatus; mode: string; total_fcfa: number; contact_name: string; city: string | null; created_at: string; boutiques: { name: string } | null };

/** Commandes visibles par l'utilisateur (sa boutique, ou toutes pour le gérant) pour un filtre. */
export async function getShopOrders(filter: ShopFilter): Promise<ShopOrderRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("id, number, status, mode, total_fcfa, contact_name, city, created_at, boutiques(name)")
    .in("status", [...SHOP_FILTERS[filter]])
    .order("created_at", { ascending: filter === "terminees" ? false : true })
    .limit(200);
  return (data ?? []) as unknown as ShopOrderRow[];
}

export async function getShopCounts(): Promise<Record<ShopFilter, number>> {
  const supabase = await createClient();
  const entries = await Promise.all(
    (Object.keys(SHOP_FILTERS) as ShopFilter[]).map(async (f) => {
      const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).in("status", [...SHOP_FILTERS[f]]);
      return [f, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<ShopFilter, number>;
}

export async function getAvailableLivreurs() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_available_livreurs");
  return (data ?? []) as { id: string; full_name: string; phone: string }[];
}
