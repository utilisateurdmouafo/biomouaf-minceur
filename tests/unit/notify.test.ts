import { describe, expect, it, vi } from "vitest";
import { sendWhatsApp } from "@/lib/whatsapp";
import { notificationView } from "@/features/notifications/view";

describe("sendWhatsApp", () => {
  it("sans WHATSAPP_TOKEN, n'appelle pas l'API", async () => {
    const fetchFn = vi.fn();
    expect(await sendWhatsApp("+237674132043", "Bonjour", { fetchFn, env: {} })).toBe("ignore");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("avec le jeton, envoie le modèle avec le texte en paramètre", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true });
    const env = { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_TEMPLATE: "notification" };
    expect(await sendWhatsApp("+237674132043", "Commande n° 12 payée", { fetchFn, env })).toBe("envoye");
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v23.0/123/messages");
    const body = JSON.parse(init.body);
    expect(body.to).toBe("237674132043");
    expect(body.template.name).toBe("notification");
    expect(body.template.components[0].parameters[0].text).toBe("Commande n° 12 payée");
    expect(init.headers.Authorization).toBe("Bearer t");
  });

  it("une réponse en erreur donne « echec »", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: false });
    expect(await sendWhatsApp("+237674132043", "x", { fetchFn, env: { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1" } })).toBe("echec");
  });
});

describe("notificationView", () => {
  it("un changement de statut de commande pointe vers la commande", () => {
    const v = notificationView({ kind: "commande_statut", payload: { order_id: "o1", number: 12, status: "payee" } });
    expect(v).toEqual({ key: "commande_statut", values: { number: 12, status: "payee" }, href: "/compte/commandes/o1" });
  });
  it("une nouvelle commande pointe vers la commande côté boutique", () => {
    expect(notificationView({ kind: "commande_nouvelle", payload: { order_id: "o2", number: 3, total: 5000 } }).href).toBe("/pro/boutique/commandes/o2");
  });
});
