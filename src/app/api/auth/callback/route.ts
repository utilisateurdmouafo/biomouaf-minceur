import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";
import { homeForRole, type Role } from "@/lib/roles";
import { publicOrigin, safeNext } from "@/lib/redirect";

/** Retour de Google (via Supabase) : ouvre la session puis renvoie vers la page demandée ou l'espace du rôle. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next");
  const locale = url.searchParams.get("locale");
  const prefix =
    locale && locale !== routing.defaultLocale && (routing.locales as readonly string[]).includes(locale) ? `/${locale}` : "";
  const safe = safeNext(next);
  const origin = publicOrigin(request.headers, url.origin);

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const { data: profile } = await supabase.from("profiles").select("role, full_name").eq("id", data.user.id).single();
      let target = safe ?? (profile ? homeForRole(profile.role as Role) : "/");
      // Compte Google sans nom : on le demande une fois
      if (profile && !profile.full_name?.trim()) target = `/bienvenue?next=${encodeURIComponent(target)}`;
      return NextResponse.redirect(new URL(`${prefix}${target === "/" && prefix ? "" : target}`, origin));
    }
  }
  return NextResponse.redirect(new URL(`${prefix}/connexion?erreur=google`, origin));
}
