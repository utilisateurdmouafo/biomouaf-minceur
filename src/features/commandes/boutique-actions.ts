"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { after } from "next/server";
import { flushPush } from "@/lib/push";

type Result = { ok: true } | { ok: false; message: string };

async function call(fn: string, args: Record<string, unknown>): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  revalidatePath("/", "layout");
  return error ? { ok: false, message: error.message } : { ok: true };
}

const id = z.guid();
const text = z.string().trim().min(1).max(300);

export async function validatePayment(orderId: string) {
  return call("validate_payment", { p_order: id.parse(orderId) });
}
export async function rejectPayment(orderId: string, reason: string) {
  return call("reject_payment", { p_order: id.parse(orderId), p_reason: text.parse(reason) });
}
export async function markPreparing(orderId: string) {
  return call("mark_preparing", { p_order: id.parse(orderId) });
}
export async function assignLivreur(orderId: string, livreurId: string) {
  const r = await call("assign_livreur", { p_order: id.parse(orderId), p_livreur: id.parse(livreurId) });
  if (r.ok) after(flushPush); // alerte sur le téléphone du livreur
  return r;
}
export async function markReadyForPickup(orderId: string) {
  return call("mark_ready_for_pickup", { p_order: id.parse(orderId) });
}
export async function markPickedUp(orderId: string) {
  return call("mark_picked_up", { p_order: id.parse(orderId) });
}
export async function markShipped(orderId: string, agency: string, shipment: string) {
  return call("mark_shipped", { p_order: id.parse(orderId), p_agency: text.parse(agency), p_shipment: text.parse(shipment) });
}

export async function setItemAvailability(orderId: string, productId: string, available: boolean) {
  return call("set_item_availability", { p_order: id.parse(orderId), p_product: id.parse(productId), p_available: z.boolean().parse(available) });
}

/** Met à jour la quantité en stock d'un produit pour la boutique de l'utilisateur (la RLS limite à sa boutique). */
export async function setStock(productId: string, boutiqueId: string, qty: number): Promise<Result> {
  const input = z.object({ p: id, b: id, q: z.number().int().min(0).max(100000) }).parse({ p: productId, b: boutiqueId, q: qty });
  const supabase = await createClient();
  const { error } = await supabase.from("stock").upsert({ product_id: input.p, boutique_id: input.b, qty: input.q });
  revalidatePath("/", "layout");
  return error ? { ok: false, message: error.message } : { ok: true };
}
