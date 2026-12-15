"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function call(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

export async function setAvailable(available: boolean) {
  return call("set_available", { p_available: z.boolean().parse(available) });
}
export async function markEnRoute(orderId: string) {
  return call("mark_en_route", { p_order: z.guid().parse(orderId) });
}
export async function markDelivered(orderId: string) {
  return call("mark_delivered", { p_order: z.guid().parse(orderId) });
}
