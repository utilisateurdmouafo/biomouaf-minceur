import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { canonicalRedirect } from "@/lib/redirect";

const intl = createIntlMiddleware(routing);

// Pages seulement : ni API, ni fichiers de Next, ni fichiers statiques
const PAGE = /^\/(?!api|_next|_vercel|.*\..*).*/;

export async function middleware(request: NextRequest) {
  // Visiteurs arrivés directement sur onrender.com : renvoyés vers le domaine public (tous les chemins)
  const to = canonicalRedirect({ headers: request.headers, path: request.nextUrl.pathname + request.nextUrl.search });
  if (to) return NextResponse.redirect(to, 301);
  if (!PAGE.test(request.nextUrl.pathname)) return NextResponse.next();

  const response = intl(request);
  // Rafraîchit la session Supabase et recopie les cookies sur la réponse
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => response.cookies.set(name, value, options)),
    },
  });
  // getClaims rafraîchit le jeton s'il a expiré, sans appel réseau quand il est encore valide
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/:path*"],
};
