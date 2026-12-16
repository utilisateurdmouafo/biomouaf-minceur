import { Webhook } from "standardwebhooks";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { codeText, sendWhatsAppCode, sendWhatsAppText } from "@/lib/whatsapp";

/**
 * « Send SMS hook » de Supabase : quand quelqu'un demande un code de connexion par numéro,
 * Supabase appelle cette adresse (signée avec SEND_SMS_HOOK_SECRET) et on envoie le code par WhatsApp.
 *
 * Deux façons d'envoyer (WHATSAPP_CODE_MODE) :
 * - « reponse » (par défaut, sans vérification Meta) : le code est gardé 10 minutes ; la cliente écrit « Code » au
 *   numéro de la boutique et le webhook /api/whatsapp/webhook lui répond avec. Si elle a déjà écrit dans les
 *   dernières 24 h, on tente aussi de l'envoyer tout de suite.
 * - « modele » (entreprise vérifiée par Meta) : modèle « Authentification » WHATSAPP_AUTH_TEMPLATE, envoyé directement.
 */
export async function POST(request: Request) {
  const secret = process.env.SEND_SMS_HOOK_SECRET;
  if (!secret) return error(500, "SEND_SMS_HOOK_SECRET manquant");
  const payload = await request.text();
  let body: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    body = new Webhook(secret.replace(/^v1,whsec_/, "")).verify(payload, Object.fromEntries(request.headers)) as typeof body;
  } catch {
    return error(401, "signature invalide");
  }
  const phone = body.user?.phone?.replace(/\D/g, ""), otp = body.sms?.otp;
  if (!phone || !otp || !/^\d{4,8}$/.test(otp)) return error(400, "numéro ou code manquant");

  if (process.env.WHATSAPP_CODE_MODE === "modele") {
    const sent = await sendWhatsAppCode(phone, otp);
    if (!sent.ok) {
      console.error("whatsapp-code", sent.status, sent.detail);
      return error(sent.status >= 400 && sent.status < 600 ? sent.status : 500, "Le code n'a pas pu être envoyé par WhatsApp.");
    }
    return Response.json({});
  }

  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!serviceKey) return error(500, "SUPABASE_SECRET_KEY manquante");
  const db = createAdmin(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
  const expires_at = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error: dbError } = await db.from("whatsapp_login_codes").upsert({ phone, code: otp, expires_at });
  if (dbError) {
    console.error("whatsapp-code", dbError.message);
    return error(500, "Le code n'a pas pu être préparé.");
  }
  // Fenêtre de 24 h déjà ouverte : le code arrive sans geste. Sinon Meta l'écarte et la réponse au « Code » prend le relais.
  await sendWhatsAppText(phone, codeText(otp));
  return Response.json({});
}

function error(http_code: number, message: string) {
  return Response.json({ error: { http_code, message } }, { status: http_code });
}
