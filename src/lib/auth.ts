import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, type Profile, type Role } from "@/lib/roles";

/** Profil de l'utilisateur connecté, ou null. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, phone, full_name, role, boutique_id, available")
    .eq("id", user.id)
    .single();
  return (data as Profile) ?? null;
});

/** Exige une connexion avec l'un des rôles donnés ; sinon redirige. */
export async function requireRole(roles: Role[], next?: string): Promise<Profile> {
  const profile = await getProfile();
  const locale = await getLocale();
  if (!profile) {
    return redirect({ href: { pathname: "/connexion", query: next ? { next } : {} }, locale });
  }
  if (!roles.includes(profile.role)) {
    return redirect({ href: homeForRole(profile.role), locale });
  }
  return profile;
}
