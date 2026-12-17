"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { vapidKeys } from "@/lib/push";

export async function pushPublicKey(): Promise<string | null> {
  return (await vapidKeys())?.publicKey ?? null;
}

const sub = z.object({ endpoint: z.url().startsWith("https://").max(999), keys: z.object({ p256dh: z.string().max(199), auth: z.string().max(99) }) });

export async function savePushSubscription(raw: unknown) {
  const s = sub.safeParse(raw);
  if (!s.success) return { ok: false as const };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const };
  await supabase.from("push_subscriptions").delete().eq("endpoint", s.data.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({ user_id: user.id, endpoint: s.data.endpoint, p256dh: s.data.keys.p256dh, auth: s.data.keys.auth });
  return { ok: !error };
}
