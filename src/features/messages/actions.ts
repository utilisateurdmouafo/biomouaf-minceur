"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function sendMessage(clientId: string, body: string) {
  const i = z.object({ c: z.guid(), b: z.string().trim().min(1).max(2000) }).safeParse({ c: clientId, b: body });
  if (!i.success) return { ok: false as const };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const };
  const { error } = await supabase.from("messages").insert({
    client_id: i.data.c, sender_id: user.id, body: i.data.b, dieteticien_id: user.id === i.data.c ? null : user.id,
  });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}
