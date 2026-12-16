import { brand } from "@/config/brand";

/** Lien WhatsApp en un clic : https://wa.me/237…?text=… */
export function waLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export type WhatsAppResult = "envoye" | "echec" | "ignore";
type Env = Partial<Record<"WHATSAPP_TOKEN" | "WHATSAPP_PHONE_NUMBER_ID" | "WHATSAPP_TEMPLATE" | "WHATSAPP_TEMPLATE_LANG", string>>;

/**
 * Envoie un message WhatsApp par l'API Cloud de Meta, avec un modèle approuvé qui a un seul paramètre texte.
 * Sans WHATSAPP_TOKEN : n'envoie rien (« ignore »), la notification reste sur le site.
 */
export async function sendWhatsApp(
  phone: string,
  text: string,
  opts: { env?: Env; fetchFn?: typeof fetch } = {},
): Promise<WhatsAppResult> {
  const env = opts.env ?? (process.env as Env);
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return "ignore";
  const fetchFn = opts.fetchFn ?? fetch;
  try {
    const res = await fetchFn(`https://graph.facebook.com/v23.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone.replace(/\D/g, ""),
        type: "template",
        template: {
          name: env.WHATSAPP_TEMPLATE || "notification",
          language: { code: env.WHATSAPP_TEMPLATE_LANG || "fr" },
          components: [{ type: "body", parameters: [{ type: "text", text: text.slice(0, 1000) }] }],
        },
      }),
    });
    return res.ok ? "envoye" : "echec";
  } catch {
    return "echec";
  }
}

type CodeEnv = Partial<Record<"WHATSAPP_TOKEN" | "WHATSAPP_PHONE_NUMBER_ID" | "WHATSAPP_AUTH_TEMPLATE" | "WHATSAPP_TEMPLATE_LANG", string>>;

/**
 * Envoie un code de connexion par WhatsApp avec un modèle « Authentification » de Meta
 * (texte imposé par Meta + bouton « Copier le code »). Le code va dans le texte et dans le bouton.
 */
export async function sendWhatsAppCode(
  phone: string,
  code: string,
  opts: { env?: CodeEnv; fetchFn?: typeof fetch } = {},
): Promise<{ ok: boolean; status: number; detail?: string }> {
  const env = opts.env ?? (process.env as CodeEnv);
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return { ok: false, status: 503, detail: "WhatsApp non configuré" };
  const fetchFn = opts.fetchFn ?? fetch;
  try {
    const res = await fetchFn(`https://graph.facebook.com/v23.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone.replace(/\D/g, ""),
        type: "template",
        template: {
          name: env.WHATSAPP_AUTH_TEMPLATE || "code_connexion",
          language: { code: env.WHATSAPP_TEMPLATE_LANG || "fr" },
          components: [
            { type: "body", parameters: [{ type: "text", text: code }] },
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
          ],
        },
      }),
    });
    if (res.ok) return { ok: true, status: 200 };
    return { ok: false, status: res.status, detail: (await res.text()).slice(0, 300) };
  } catch (e) {
    return { ok: false, status: 502, detail: e instanceof Error ? e.message : "réseau" };
  }
}

/** Texte du message qui porte le code (réponse libre, sans modèle Meta). */
export function codeText(code: string): string {
  return `${brand.name} : votre code de connexion est ${code}. Il expire dans 10 minutes. Ne le donnez à personne.`;
}

/**
 * Envoie un message texte libre. Meta ne le délivre que si la cliente a écrit au numéro dans les 24 dernières heures
 * (« fenêtre de service ») ; ces réponses sont gratuites et ne demandent ni modèle ni vérification d'entreprise.
 */
export async function sendWhatsAppText(
  phone: string,
  text: string,
  opts: { env?: CodeEnv; fetchFn?: typeof fetch } = {},
): Promise<{ ok: boolean; status: number; detail?: string }> {
  const env = opts.env ?? (process.env as CodeEnv);
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return { ok: false, status: 503, detail: "WhatsApp non configuré" };
  const fetchFn = opts.fetchFn ?? fetch;
  try {
    const res = await fetchFn(`https://graph.facebook.com/v23.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: phone.replace(/\D/g, ""), type: "text", text: { body: text } }),
    });
    if (res.ok) return { ok: true, status: 200 };
    return { ok: false, status: res.status, detail: (await res.text()).slice(0, 300) };
  } catch (e) {
    return { ok: false, status: 502, detail: e instanceof Error ? e.message : "réseau" };
  }
}
