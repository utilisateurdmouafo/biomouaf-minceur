import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";
import { publicOrigin, safeNext } from "@/lib/redirect";

/** Retour de Google (via Supabase) : ouvre la session puis renvoie vers la page demandée, sinon l'accueil. */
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
    // Le retour de Google arrive parfois deux fois (navigateur, appli installée) : le 2e échange échoue
    // alors que la session est déjà ouverte. Si la personne est connectée, c'est une réussite.
    const userId = !error && data.user ? data.user.id : (await supabase.auth.getClaims()).data?.claims?.sub;
    if (userId) {
      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", userId).single();
      // Choix de Dario (17/12) : après chaque connexion, l'accueil, sauf page demandée (panier, rendez-vous…)
      let target = safe ?? "/";
      // Compte Google sans nom : on le demande une fois
      if (profile && !profile.full_name?.trim()) target = `/bienvenue?next=${encodeURIComponent(target)}`;
      return NextResponse.redirect(new URL(`${prefix}${target === "/" && prefix ? "" : target}`, origin));
    }
  }
  return NextResponse.redirect(new URL(`${prefix}/connexion?erreur=google`, origin));
}
