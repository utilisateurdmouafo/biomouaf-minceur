"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addWeight(clientId: string, kg: number, date: string) {
  const i = z.object({ c: z.guid(), kg: z.number().min(20).max(300), d: z.iso.date() }).safeParse({ c: clientId, kg, d: date });
  if (!i.success) return { ok: false as const, error: "invalid" as const };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_weight", { p_client: i.data.c, p_kg: Math.round(i.data.kg * 10) / 10, p_date: i.data.d });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, error: "invalid" as const } : { ok: true as const };
}

export async function addAssessment(clientId: string, notes: string) {
  const i = z.object({ c: z.guid(), n: z.string().trim().min(1).max(5000) }).parse({ c: clientId, n: notes });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("assessments").insert({ client_id: i.c, dieteticien_id: user!.id, notes: i.n });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}
