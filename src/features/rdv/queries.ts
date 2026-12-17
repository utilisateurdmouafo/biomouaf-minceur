import "server-only";
import { createClient } from "@/lib/supabase/server";

export type AppointmentRow = {
  id: string; type: "bilan" | "suivi"; mode: "boutique" | "visio"; starts_at: string; status: "confirme" | "annule";
  visio_channel: "whatsapp" | "meet" | null; visio_link: string | null; price_fcfa: number; cashout_fee_fcfa: number;
  attendance: "venue" | "absente" | null; refund_fcfa: number | null; refund_status: "a_rembourser" | "rembourse" | null;
  payment_choice: string; payment_operator: "orange" | "mtn" | null; payment_code: string | null;
  payment_status: "sur_place" | "attente" | "a_verifier" | "payee" | "refuse"; boutique_id: string; client_id: string; dieteticien_id: string;
  boutiques: { name: string } | null;
  client: { full_name: string; phone: string | null } | null;
};

const COLS = `id, type, mode, starts_at, status, visio_channel, visio_link, price_fcfa, cashout_fee_fcfa, attendance, refund_fcfa, refund_status, payment_choice, payment_operator, payment_code,
  payment_status, boutique_id, client_id, dieteticien_id, boutiques(name)`;

/** Rendez-vous visibles par l'utilisateur (la RLS filtre), avec le nom et le téléphone du client pour l'équipe. */
export async function getAppointments(opts: { upcoming?: boolean; clientId?: string; paymentToCheck?: boolean; followUp?: boolean } = {}): Promise<AppointmentRow[]> {
  const supabase = await createClient();
  let q = supabase.from("appointments").select(COLS).order("starts_at");
  if (opts.upcoming) q = q.gte("starts_at", new Date(Date.now() - 2 * 3600_000).toISOString()).eq("status", "confirme");
  // Passés à traiter : payés sans présence notée (30 derniers jours) ou remboursement d'absence à faire
  if (opts.followUp) q = q.lt("starts_at", new Date().toISOString()).eq("status", "confirme")
    .gte("starts_at", new Date(Date.now() - 30 * 86400_000).toISOString())
    .or("and(payment_status.eq.payee,attendance.is.null),refund_status.eq.a_rembourser");
  if (opts.clientId) q = q.eq("client_id", opts.clientId);
  if (opts.paymentToCheck) q = q.eq("payment_status", "a_verifier").eq("status", "confirme");
  const { data } = await q.limit(300);
  const rows = (data ?? []) as unknown as Omit<AppointmentRow, "client">[];
  const ids = [...new Set(rows.map((r) => r.client_id))];
  const { data: clients } = ids.length ? await supabase.rpc("staff_client_contacts", { p_ids: ids }) : { data: [] };
  const byId = new Map(((clients ?? []) as { id: string; full_name: string; phone: string | null }[]).map((c) => [c.id, c]));
  return rows.map((r) => ({ ...r, client: byId.get(r.client_id) ?? null }));
}
