import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUserId } from "@/lib/auth";

export type OrderStatus =
  | "attente_paiement" | "paiement_a_verifier" | "paiement_refuse" | "payee" | "preparation" | "pret_a_retirer" | "attribuee"
  | "expediee" | "en_route" | "livree" | "retiree" | "annulee";

export type OrderDetail = {
  id: string; number: number; status: OrderStatus; mode: "livraison" | "retrait" | "devis"; created_at: string;
  city: string | null; quarter: string | null; address: string | null; contact_name: string; contact_phone: string | null;
  subtotal_fcfa: number; delivery_fee_fcfa: number; cashout_fee_fcfa: number; total_fcfa: number; payment_operator: "orange" | "mtn" | null; payment_code: string | null;
  payment_rejection_reason: string | null; agency_name: string | null; shipment_number: string | null; delivery_method: "livreur" | "agence" | null;
  boutique_id: string; client_id: string;
  pickup_points: { name: string; address: string } | null;
  order_items: { product_id: string; name: string; unit_price_fcfa: number; qty: number; available: boolean | null }[];
  order_events: { status: OrderStatus; note: string | null; created_at: string }[];
};

const DETAIL = `id, number, status, mode, created_at, city, quarter, address, contact_name, contact_phone, subtotal_fcfa, delivery_fee_fcfa, cashout_fee_fcfa,
  total_fcfa, payment_operator, payment_code, payment_rejection_reason, agency_name, shipment_number, delivery_method, boutique_id, client_id,
  pickup_points(name, address), order_items(product_id, name, unit_price_fcfa, qty, available), order_events(status, note, created_at)`;

/** Une commande lisible par l'utilisateur connecté (la RLS décide), ou null. */
export async function getOrder(id: string): Promise<OrderDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select(DETAIL).eq("id", id).order("created_at", { referencedTable: "order_events" }).maybeSingle();
  return data as OrderDetail | null;
}

export type OrderSummary = Pick<OrderDetail, "id" | "number" | "status" | "mode" | "total_fcfa" | "created_at">;

export async function getMyOrders(): Promise<OrderSummary[]> {
  const supabase = await createClient();
  const userId = await getUserId();
  if (!userId) return [];
  const { data } = await supabase.from("orders").select("id, number, status, mode, total_fcfa, created_at").eq("client_id", userId).order("created_at", { ascending: false });
  return (data ?? []) as OrderSummary[];
}
