/** Texte (clé de traduction + valeurs) et lien de chaque notification. Partagé par la cloche et WhatsApp. */
export type NotificationRow = { kind: string; payload: Record<string, unknown> };
export type NotificationView = { key: string; values: Record<string, string | number>; href: string };

const str = (v: unknown) => (v == null ? "" : String(v));

export function notificationView(n: NotificationRow, role: string = "client"): NotificationView {
  const p = n.payload ?? {};
  const staff = role !== "client";
  switch (n.kind) {
    case "commande_nouvelle":
    case "commande_attente":
      return { key: n.kind, values: { number: Number(p.number), total: Number(p.total) }, href: `/pro/boutique/commandes/${str(p.order_id)}` };
    case "commande_statut":
      return { key: n.kind, values: { number: Number(p.number), status: str(p.status) }, href: `/compte/commandes/${str(p.order_id)}` };
    case "article_indisponible":
      return { key: n.kind, values: { number: Number(p.number), name: str(p.name) }, href: `/compte/commandes/${str(p.order_id)}` };
    case "commande_livree":
      return { key: n.kind, values: { number: Number(p.number) }, href: `/pro/boutique/commandes/${str(p.order_id)}` };
    case "livraison_attribuee":
      return { key: n.kind, values: { number: Number(p.number) }, href: "/pro/livreur" };
    case "rdv_confirme":
    case "rdv_annule":
    case "rdv_rappel":
    case "rdv_paiement":
    case "rdv_lien":
    case "rdv_absence":
    case "rdv_rembourse":
      return {
        key: n.kind,
        values: { startsAt: str(p.starts_at), paymentStatus: str(p.payment_status), amount: Number(p.refund ?? 0) },
        href: staff ? "/pro/dieteticien" : "/compte",
      };
    case "devis_recu":
      return { key: n.kind, values: { amount: Number(p.amount) }, href: "/compte#devis" };
    case "message":
      return { key: n.kind, values: {}, href: staff && p.client_id ? `/pro/dieteticien/clients/${str(p.client_id)}` : "/compte/messages" };
    default:
      return { key: "autre", values: {}, href: "/" };
  }
}
