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

/** Origine publique du site derrière un proxy (Render) : SITE_URL, sinon en-têtes transmis, sinon l'URL reçue. */
export function publicOrigin(headers: Headers, fallback: string): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!host) return fallback;
  const proto = headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host.split(",")[0].trim()}`;
}
