"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type Slot = { startsAt: string; taken: boolean };

export async function getFreeSlots(boutiqueId: string, date: string): Promise<Slot[]> {
  const input = z.object({ b: z.guid(), d: z.iso.date() }).parse({ b: boutiqueId, d: date });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_free_slots", { p_boutique: input.b, p_date: input.d });
  if (error) throw error;
  return (data as { starts_at: string; taken: boolean }[]).map((s) => ({ startsAt: s.starts_at, taken: s.taken }));
}

const bookSchema = z.object({
  boutiqueId: z.guid(),
  startsAt: z.iso.datetime({ offset: true }),
  type: z.enum(["bilan", "suivi"]),
  mode: z.enum(["boutique", "visio"]),
  visioChannel: z.enum(["whatsapp", "meet"]).nullable(),
  paymentChoice: z.enum(["mobile_money"]).default("mobile_money"),
  operator: z.enum(["orange", "mtn"]).nullable(),
  paymentCode: z.string().trim().max(60).nullable(),
});

export type BookResult = { ok: true; id: string } | { ok: false; error: "taken" | "code" | "login" | "unknown" };

export async function bookAppointment(input: z.input<typeof bookSchema>): Promise<BookResult> {
  const parsed = bookSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "unknown" };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "login" };
  const { data, error } = await supabase.rpc("book_appointment", {
    p_boutique: d.boutiqueId, p_starts_at: d.startsAt, p_type: d.type, p_mode: d.mode, p_visio_channel: d.visioChannel,
    p_payment_choice: d.paymentChoice, p_operator: d.operator, p_payment_code: d.paymentCode,
  });
  revalidatePath("/", "layout");
  if (error) {
    if (/créneau indisponible/.test(error.message)) return { ok: false, error: "taken" };
    if (error.code === "23505" || /code de transaction/.test(error.message)) return { ok: false, error: "code" };
    console.error("book_appointment", error);
    return { ok: false, error: "unknown" };
  }
  return { ok: true, id: data as string };
}

/** La cliente envoie le code de paiement de son rendez-vous (réservé avant, payé ensuite). */
export async function payAppointment(id: string, operator: string, code: string) {
  const input = z.object({ id: z.guid(), operator: z.enum(["orange", "mtn"]), code: z.string().trim().min(4).max(60) }).safeParse({ id, operator, code });
  if (!input.success) return { ok: false as const, error: "invalid" as const };
  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_appointment", { p_id: input.data.id, p_operator: input.data.operator, p_payment_code: input.data.code });
  revalidatePath("/", "layout");
  if (error) return { ok: false as const, error: error.code === "23505" ? ("duplicate_code" as const) : ("unknown" as const) };
  return { ok: true as const };
}

export async function markAbsent(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_appointment_absent", { p_id: z.guid().parse(id) });
  revalidatePath("/", "layout");
  return { ok: !error };
}

export async function markRefunded(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_appointment_refunded", { p_id: z.guid().parse(id) });
  revalidatePath("/", "layout");
  return { ok: !error };
}

export async function cancelAppointment(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", { p_id: z.guid().parse(id) });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

export async function validateAppointmentPayment(id: string, ok: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("validate_appointment_payment", { p_id: z.guid().parse(id), p_ok: z.boolean().parse(ok) });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

export async function setVisioLink(id: string, link: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_visio_link", { p_id: z.guid().parse(id), p_link: z.string().trim().max(500).parse(link) });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

/** Disponibilités : le diététicien ajoute ou retire une plage (la RLS limite à ses propres plages). */
export async function addAvailability(startsAt: string, endsAt: string) {
  const i = z.object({ s: z.iso.datetime({ offset: true }), e: z.iso.datetime({ offset: true }) }).parse({ s: startsAt, e: endsAt });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("availability").insert({ dieteticien_id: user!.id, starts_at: i.s, ends_at: i.e });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

export async function deleteAvailability(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("availability").delete().eq("id", z.guid().parse(id));
  revalidatePath("/", "layout");
  return error ? { ok: false as const, message: error.message } : { ok: true as const };
}

export type MonthDay = { day: string; free: number; total: number };

/** Calendrier du mois : créneaux libres et total pour chaque jour. */
export async function getMonthSlots(boutiqueId: string, month: string): Promise<MonthDay[]> {
  const input = z.object({ b: z.guid(), m: z.iso.date() }).parse({ b: boutiqueId, m: month });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_month_slots", { p_boutique: input.b, p_month: input.m });
  if (error) throw error;
  return (data as { day: string; free: number; total: number }[]).map((d) => ({ day: d.day, free: d.free, total: d.total }));
}
