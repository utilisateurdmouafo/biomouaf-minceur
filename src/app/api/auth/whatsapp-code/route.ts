import { Webhook } from "standardwebhooks";
import { sendWhatsAppCode } from "@/lib/whatsapp";

/**
 * « Send SMS hook » de Supabase : quand quelqu'un demande un code de connexion par numéro,
 * Supabase appelle cette adresse (signée avec SEND_SMS_HOOK_SECRET) et on envoie le code par WhatsApp.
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
  const phone = body.user?.phone, otp = body.sms?.otp;
  if (!phone || !otp || !/^\d{4,8}$/.test(otp)) return error(400, "numéro ou code manquant");
  const sent = await sendWhatsAppCode(phone, otp);
  if (!sent.ok) {
    console.error("whatsapp-code", sent.status, sent.detail);
    return error(sent.status >= 400 && sent.status < 600 ? sent.status : 500, "Le code n'a pas pu être envoyé par WhatsApp.");
  }
  return Response.json({});
}

function error(http_code: number, message: string) {
  return Response.json({ error: { http_code, message } }, { status: http_code });
}
