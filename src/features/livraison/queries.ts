import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUserId } from "@/lib/auth";

export type LivreurDelivery = {
  order_id: string; status: "attribuee" | "en_route" | "livree"; assigned_at: string; updated_at: string;
  orders: { number: number; contact_name: string; contact_phone: string | null; address: string | null; quarter: string | null; city: string | null; order_items: { name: string; qty: number }[] };
};

export async function getMyDeliveries(): Promise<LivreurDelivery[]> {
  const supabase = await createClient();
  const userId = await getUserId();
  const since = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
  const { data } = await supabase
    .from("deliveries")
    .select("order_id, status, assigned_at, updated_at, orders(number, contact_name, contact_phone, address, quarter, city, order_items(name, qty))")
    .eq("livreur_id", userId!)
    .or(`status.neq.livree,updated_at.gte.${since}`)
    .order("assigned_at");
  return (data ?? []) as unknown as LivreurDelivery[];
}
