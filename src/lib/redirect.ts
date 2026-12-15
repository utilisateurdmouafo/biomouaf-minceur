/** Chemin interne sûr pour un retour après connexion : refuse tout ce qui sortirait du site (//x, /\x, URL absolue). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  try {
    const base = "https://site.invalid";
    const u = new URL(next, base);
    return u.origin === base ? u.pathname + u.search + u.hash : null;
  } catch {
    return null;
  }
}

/** Origine publique du site derrière un proxy : domaine transmis par le relais Cloudflare s'il est autorisé
 * (PUBLIC_HOSTS), sinon SITE_URL, sinon en-têtes transmis, sinon l'URL reçue. */
export function publicOrigin(headers: Headers, fallback: string): string {
  const allowed = (process.env.PUBLIC_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  const viaRelay = headers.get("x-public-host")?.trim().toLowerCase();
  if (viaRelay && allowed.includes(viaRelay)) return `https://${viaRelay}`;
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!host) return fallback;
  const proto = headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host.split(",")[0].trim()}`;
}

type CanonicalEnv = { SITE_URL?: string; PUBLIC_HOSTS?: string };

/** Adresse publique vers laquelle renvoyer (301) un visiteur arrivé directement sur *.onrender.com,
 * ou null. Le relais Cloudflare (x-public-host autorisé), la vérification de santé de Render et le
 * travail en local ne sont jamais redirigés. */
export function canonicalRedirect(
  req: { headers: Headers; path: string },
  env: CanonicalEnv = { SITE_URL: process.env.SITE_URL, PUBLIC_HOSTS: process.env.PUBLIC_HOSTS },
): string | null {
  if (!env.SITE_URL) return null;
  const target = new URL(env.SITE_URL);
  const allowed = (env.PUBLIC_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(target.hostname)) return null;
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  if (!host.endsWith(".onrender.com")) return null;
  const viaRelay = req.headers.get("x-public-host")?.trim().toLowerCase();
  if (viaRelay && allowed.includes(viaRelay)) return null;
  if (req.path === "/api/sante" || req.path.startsWith("/api/sante?")) return null;
  return target.origin + req.path;
}
