"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ROLES } from "@/lib/roles";

const staffRole = z.enum(ROLES);
const boutique = z.guid().nullable();

function errorKey(message: string | undefined) {
  if (!message) return "unknown" as const;
  if (message.includes("au moins un gérant")) return "lastManager" as const;
  if (message.includes("boutique doit")) return "needBoutique" as const;
  if (message.includes("adresse invalide")) return "badEmail" as const;
  if (message.includes("numéro invalide")) return "badPhone" as const;
  if (message.includes("nom manquant")) return "needName" as const;
  return "unknown" as const;
}

export async function inviteStaff(email: string, role: string, boutiqueId: string | null, name = "") {
  const i = z.object({ e: z.email(), r: staffRole.exclude(["client"]), b: boutique }).safeParse({ e: email.trim(), r: role, b: boutiqueId || null });
  if (!i.success) return { ok: false as const, error: "badEmail" as const };
  const supabase = await createClient();
  const { error } = await supabase.rpc("invite_staff_named", { p_email: i.data.e, p_name: name.trim().slice(0, 120), p_role: i.data.r, p_boutique: i.data.b });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, error: errorKey(error.message) } : { ok: true as const };
}

export async function setStaffRole(profileId: string, role: string, boutiqueId: string | null) {
  const i = z.object({ p: z.guid(), r: staffRole, b: boutique }).parse({ p: profileId, r: role, b: boutiqueId || null });
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_role", { p_profile: i.p, p_role: i.r, p_boutique: i.b });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, error: errorKey(error.message) } : { ok: true as const };
}

export async function removeInvite(email: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_invite", { p_email: z.email().parse(email) });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}

/** Ajout par numéro (connexion par code WhatsApp) : le nom donné est celui retenu sur le site. */
export async function inviteStaffPhone(phone: string, name: string, role: string, boutiqueId: string | null) {
  if (!name.trim()) return { ok: false as const, error: "needName" as const };
  const i = z.object({ r: staffRole.exclude(["client"]), b: boutique }).safeParse({ r: role, b: boutiqueId || null });
  if (!i.success) return { ok: false as const, error: "unknown" as const };
  const supabase = await createClient();
  const { error } = await supabase.rpc("invite_staff_phone", { p_phone: phone, p_name: name.trim().slice(0, 120), p_role: i.data.r, p_boutique: i.data.b });
  revalidatePath("/", "layout");
  return error ? { ok: false as const, error: errorKey(error.message) } : { ok: true as const };
}

export async function removePhoneInvite(phone: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_phone_invite", { p_phone: z.string().max(30).parse(phone) });
  revalidatePath("/", "layout");
  return error ? { ok: false as const } : { ok: true as const };
}
