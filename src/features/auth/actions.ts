"use server";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getProfile } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";
import { safeNext } from "@/lib/redirect";

/** Après validation du code : renvoie vers la page demandée ou l'espace du rôle. */
export async function completeLogin(next: string | null) {
  const profile = await getProfile();
  const locale = await getLocale();
  const target = safeNext(next) ?? (profile ? homeForRole(profile.role) : "/");
  // Première connexion par numéro : on demande le nom une fois
  if (profile && !profile.full_name?.trim()) redirect({ href: { pathname: "/bienvenue", query: { next: target } }, locale });
  redirect({ href: target, locale });
}

/** Enregistre le nom donné à la première connexion, puis continue vers la page prévue. */
export async function saveMyName(_: { error: boolean }, form: FormData): Promise<{ error: boolean }> {
  const name = String(form.get("full_name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return { error: true };
  const profile = await getProfile();
  if (!profile) return { error: true };
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: name }).eq("id", profile.id);
  if (error) return { error: true };
  redirect({ href: safeNext(String(form.get("next") ?? "")) ?? homeForRole(profile.role), locale: await getLocale() });
  return { error: false };
}

export async function logout() {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect({ href: "/", locale: await getLocale() });
}
