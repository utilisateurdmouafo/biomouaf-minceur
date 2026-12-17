import "server-only";
import webpush from "web-push";
import { createClient as createAdmin, type SupabaseClient } from "@supabase/supabase-js";
import { createTranslator } from "next-intl";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { brand } from "@/config/brand";
import { notificationText } from "@/features/notifications/text";
import fr from "../../messages/fr.json";

/** Seules ces alertes partent sur le téléphone (demande de Dario, 17/12). */
export const PUSH_KINDS = ["commande_nouvelle", "livraison_attribuee"] as const;

function admin(): SupabaseClient | null {
  const key = process.env.SUPABASE_SECRET_KEY;
  return key ? createAdmin(SUPABASE_URL, key, { auth: { persistSession: false } }) : null;
}

let cached: { publicKey: string; privateKey: string } | null = null;

/** Clés d'envoi : créées une fois par le serveur et gardées dans la base (personne n'a à les recopier). */
export async function vapidKeys(): Promise<{ publicKey: string; privateKey: string } | null> {
  if (cached) return cached;
  const db = admin();
  if (!db) return null;
  const read = async () => {
    const { data } = await db.from("app_keys").select("name, value").in("name", ["vapid_public", "vapid_private"]);
    const m = new Map((data ?? []).map((r) => [r.name as string, r.value as string]));
    return m.get("vapid_public") && m.get("vapid_private") ? { publicKey: m.get("vapid_public")!, privateKey: m.get("vapid_private")! } : null;
  };
  let keys = await read();
  if (!keys) {
    const k = webpush.generateVAPIDKeys();
    // si deux serveurs créent en même temps, le premier gagne : on relit ensuite
    await db.from("app_keys").upsert([{ name: "vapid_public", value: k.publicKey }, { name: "vapid_private", value: k.privateKey }], { onConflict: "name", ignoreDuplicates: true });
    keys = await read();
  }
  cached = keys;
  return keys;
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

async function sendTo(db: SupabaseClient, subs: Sub[], payload: string): Promise<number> {
  let ok = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: "high" });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id); // téléphone désabonné
    }
  }));
  return ok;
}

/**
 * Envoie sur les téléphones abonnés les alertes « commande payée » et « livraison confiée » pas encore envoyées
 * (moins de 30 min). Appelé juste après l'action qui les crée ; ne fait jamais échouer cette action.
 */
export async function flushPush(): Promise<void> {
  try {
    const db = admin();
    const keys = await vapidKeys();
    if (!db || !keys) return;
    webpush.setVapidDetails(`mailto:${brand.contact.email}`, keys.publicKey, keys.privateKey);
    const since = new Date(Date.now() - 30 * 60_000).toISOString();
    const { data: rows } = await db.from("notifications").select("id, user_id, kind, payload, profiles!inner(role)")
      .in("kind", PUSH_KINDS as unknown as string[]).is("push_status", null).gte("created_at", since).limit(50);
    if (!rows?.length) return;
    // on réserve les lignes d'abord : deux appels simultanés n'envoient pas deux fois
    const ids = rows.map((r) => r.id as string);
    const { data: claimed } = await db.from("notifications").update({ push_status: "envoi" }).in("id", ids).is("push_status", null).select("id");
    const mine = new Set((claimed ?? []).map((r) => r.id as string));
    const t = createTranslator({ locale: "fr", messages: fr });
    for (const n of rows.filter((r) => mine.has(r.id as string))) {
      const role = (n.profiles as unknown as { role: string }).role;
      const { text, href } = notificationText(n as never, t as never, "fr", role);
      const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.user_id);
      const sent = subs?.length ? await sendTo(db, subs as Sub[], JSON.stringify({ title: brand.name, body: text, url: href, tag: n.id })) : 0;
      await db.from("notifications").update({ push_status: sent ? "envoye" : "sans_telephone", push_sent_at: sent ? new Date().toISOString() : null }).eq("id", n.id);
    }
  } catch (e) {
    console.error("alertes téléphone", e);
  }
}

/** Alerte d'essai sur les téléphones de la personne. */
export async function testPush(userId: string): Promise<number> {
  const db = admin();
  const keys = await vapidKeys();
  if (!db || !keys) return 0;
  webpush.setVapidDetails(`mailto:${brand.contact.email}`, keys.publicKey, keys.privateKey);
  const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  return subs?.length ? sendTo(db, subs as Sub[], JSON.stringify({ title: brand.name, body: "Essai : les alertes arrivent bien sur ce téléphone.", url: "/pro", tag: "essai" })) : 0;
}
