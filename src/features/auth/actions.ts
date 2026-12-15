"use server";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getProfile } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";

/** Après validation du code : renvoie vers la page demandée ou l'espace du rôle. */
export async function completeLogin(next: string | null) {
  const profile = await getProfile();
  const locale = await getLocale();
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  redirect({ href: safeNext ?? (profile ? homeForRole(profile.role) : "/"), locale });
}

export async function logout() {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect({ href: "/", locale: await getLocale() });
}
