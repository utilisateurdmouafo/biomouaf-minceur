import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, type Profile, type Role } from "@/lib/roles";

/**
 * Identifiant de l'utilisateur connecté, ou null. getClaims() vérifie la signature du jeton sur place
 * (clés publiques mises en cache) au lieu d'appeler le serveur d'authentification à chaque page.
 */
export const getUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
});

/** Profil de l'utilisateur connecté, ou null. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const id = await getUserId();
  if (!id) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, phone, full_name, role, boutique_id, available")
    .eq("id", id)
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
