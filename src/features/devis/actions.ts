"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { after } from "next/server";
import { flushPush } from "@/lib/push";

export async function requestQuote(kind: string, details: string) {
  const i = z.object({ k: z.enum(["programme", "gros"]), d: z.string().trim().min(5).max(3000) }).safeParse({ k: kind, d: details });
  if (!i.success) return { ok: false as const };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const };
  const { error } = await supabase.from("quote_requests").insert({ client_id: user.id, kind: i.data.k, details: i.data.d });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}

export async function sendQuote(requestId: string, amount: number, content: string, boutiqueId: string) {
  const i = z.object({ r: z.guid(), a: z.number().int().min(1).max(100_000_000), c: z.string().trim().max(5000), b: z.guid() })
    .parse({ r: requestId, a: amount, c: content, b: boutiqueId });
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_quote", { p_request: i.r, p_amount: i.a, p_content: i.c, p_boutique: i.b });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

export async function acceptQuote(quoteId: string, operator: string, code: string) {
  const i = z.object({ q: z.guid(), o: z.enum(["orange", "mtn"]), c: z.string().trim().min(4).max(60) }).safeParse({ q: quoteId, o: operator, c: code });
  if (!i.success) return { ok: false as const, error: "invalid" as const };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_quote", { p_quote: i.data.q, p_operator: i.data.o, p_payment_code: i.data.c });
  revalidatePath("/", "layout");
  if (error) return { ok: false as const, error: error.code === "23505" ? ("duplicate_code" as const) : ("unknown" as const) };
  after(flushPush);
  return { ok: true as const, orderId: data as string };
}

export async function refuseQuote(quoteId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("refuse_quote", { p_quote: z.guid().parse(quoteId) });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}
