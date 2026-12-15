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
