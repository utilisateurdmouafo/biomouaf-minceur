"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { after } from "next/server";
import { flushPush } from "@/lib/push";

export async function cancelMyOrder(orderId: string) {
  const id = z.guid().parse(orderId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order", { p_order: id });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}

export async function resubmitPayment(orderId: string, operator: string, code: string) {
  const input = z.object({ id: z.guid(), operator: z.enum(["orange", "mtn"]), code: z.string().trim().min(4).max(60) }).safeParse({ id: orderId, operator, code });
  if (!input.success) return { ok: false as const, error: "invalid" as const };
  const supabase = await createClient();
  const { error } = await supabase.rpc("resubmit_payment", { p_order: input.data.id, p_operator: input.data.operator, p_payment_code: input.data.code });
  revalidatePath("/", "layout");
  if (error) return { ok: false as const, error: error.code === "23505" ? ("duplicate_code" as const) : ("unknown" as const) };
  after(flushPush); // alerte sur le téléphone de l'équipe
  return { ok: true as const };
}
