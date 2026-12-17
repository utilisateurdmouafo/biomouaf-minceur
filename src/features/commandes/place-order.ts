"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { after } from "next/server";
import { flushPush } from "@/lib/push";
import { normalizePhone } from "@/lib/phone";

const schema = z.object({
  items: z.array(z.object({ productId: z.guid(), qty: z.number().int().min(1).max(100) })).min(1).max(50),
  mode: z.enum(["livraison", "retrait"]),
  pickupPointId: z.guid().nullable(),
  zoneId: z.guid().nullable(),
  quarter: z.string().trim().max(100).nullable(),
  address: z.string().trim().max(500).nullable(),
  contactName: z.string().trim().min(2).max(100),
  contactPhone: z.string().trim(),
  operator: z.enum(["orange", "mtn"]).nullable().optional(),
  paymentCode: z.string().trim().min(4).max(60).nullable().optional(), // sans code : « en attente de paiement »
});

export type PlaceOrderInput = z.input<typeof schema>;
export type PlaceOrderResult = { ok: true; orderId: string } | { ok: false; error: "invalid" | "login" | "duplicate_code" | "stock" | "unavailable" | "unknown" };

/** Action serveur : valide les entrées puis appelle place_order (prix, frais et stock vérifiés dans la base). */
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const parsed = schema.safeParse(input);
  const phone = parsed.success ? normalizePhone(parsed.data.contactPhone) : null;
  if (!parsed.success || !phone) return { ok: false, error: "invalid" };
  const d = parsed.data;
  if (d.mode === "livraison" && (!d.zoneId || !d.address)) return { ok: false, error: "invalid" };
  if (d.mode === "retrait" && !d.pickupPointId) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "login" };

  await supabase.from("profiles").update({ full_name: d.contactName }).eq("id", user.id).eq("full_name", "");

  const { data, error } = await supabase.rpc("place_order", {
    p_items: d.items.map((i) => ({ product_id: i.productId, qty: i.qty })),
    p_mode: d.mode,
    p_pickup_point_id: d.mode === "retrait" ? d.pickupPointId : null,
    p_zone_id: d.mode === "livraison" ? d.zoneId : null,
    p_quarter: d.mode === "livraison" ? d.quarter : null,
    p_address: d.mode === "livraison" ? d.address : null,
    p_contact_phone: phone,
    p_operator: d.operator ?? null,
    p_payment_code: d.paymentCode ?? null,
    p_contact_name: d.contactName,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "duplicate_code" };
    if (/stock insuffisant/.test(error.message)) return { ok: false, error: "stock" };
    if (/indisponible|inconnu/.test(error.message)) return { ok: false, error: "unavailable" };
    console.error("place_order", error);
    return { ok: false, error: "unknown" };
  }
  if (d.paymentCode) after(flushPush); // commande déjà payée : alerte sur le téléphone de l'équipe
  return { ok: true, orderId: data as string };
}
