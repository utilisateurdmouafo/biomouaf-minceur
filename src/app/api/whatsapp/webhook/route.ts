import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { brand } from "@/config/brand";
import { codeText, sendWhatsAppText } from "@/lib/whatsapp";

/**
 * Webhook WhatsApp de Meta (App > WhatsApp > Configuration, champ « messages »).
 * Quand une cliente écrit au numéro de la boutique, on lui répond avec le code de connexion qu'elle vient de demander
 * sur le site (table whatsapp_login_codes). Sans code en attente et si elle a écrit « code », on lui explique la marche.
 */

/** Vérification de l'adresse par Meta : renvoie hub.challenge si le jeton correspond à WHATSAPP_VERIFY_TOKEN. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === token) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("refusé", { status: 403 });
}

type Incoming = { from?: string; type?: string; text?: { body?: string } };
type Payload = { entry?: { changes?: { field?: string; value?: { messages?: Incoming[] } }[] }[] };

export async function POST(request: Request) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!appSecret || !serviceKey) return new Response("non configuré", { status: 500 });
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-hub-signature-256"), appSecret)) {
    return new Response("signature invalide", { status: 401 });
  }
  let payload: Payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("ok");
  }
  const messages = (payload.entry ?? []).flatMap((e) => (e.changes ?? []).flatMap((c) => c.value?.messages ?? []));
  if (messages.length === 0) return new Response("ok"); // accusés de lecture, statuts…

  const db = createAdmin(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
  const done = new Set<string>();
  for (const m of messages) {
    const phone = m.from?.replace(/\D/g, "");
    if (!phone || done.has(phone)) continue;
    done.add(phone);
    const { data } = await db
      .from("whatsapp_login_codes")
      .select("code")
      .eq("phone", phone)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (data?.code) {
      const sent = await sendWhatsAppText(phone, codeText(data.code));
      if (sent.ok) await db.from("whatsapp_login_codes").delete().eq("phone", phone);
      else console.error("whatsapp-webhook", sent.status, sent.detail);
    } else if (/\bcode\b/i.test(m.text?.body ?? "")) {
      await sendWhatsAppText(
        phone,
        `${brand.name} : pour recevoir un code, entrez d'abord votre numéro sur ${process.env.SITE_URL ?? ""}/fr/connexion puis renvoyez « Code » ici.`,
      );
    }
  }
  return new Response("ok");
}

/** Meta signe le corps brut : en-tête X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(corps, secret de l'app). */
function validSignature(raw: string, header: string | null, secret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(header.slice(7));
  return given.length === expected.length && timingSafeEqual(given, expected);
}
