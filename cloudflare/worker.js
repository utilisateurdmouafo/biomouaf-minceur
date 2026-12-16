// Relais Cloudflare : les visiteurs arrivent sur le domaine public (ex. biomouafsolution.com),
// Cloudflare va chercher la page sur Render à leur place et la leur renvoie.
// Réglages (variables du Worker) : ORIGIN = adresse Render, PUBLIC_HOST = domaine public sans www.
//
// Rapidité : Render (offre gratuite) est lent et s'endort. Le relais garde donc une copie, au plus près du visiteur :
// - fichiers statiques (JS, CSS, polices, images du site) : gardés longtemps ;
// - pages publiques (accueil, boutique, fiches produit, résultats, pages légales) pour les visiteurs NON connectés :
//   copie fraîche 60 s, puis servie aussitôt pendant qu'une nouvelle copie est préparée en arrière-plan (7 jours max).
// Tout le reste (espace pro, compte, panier, paiement, API, visiteurs connectés) va toujours directement à Render.

const FRESH_SECONDS = 60;
const STALE_SECONDS = 7 * 24 * 3600;
const STATIC_SECONDS = 24 * 3600;

const IMMUTABLE = /^\/_next\/static\//;
const STATIC_FILE = /\.(?:js|css|woff2?|ttf|png|jpe?g|webp|avif|gif|svg|ico|txt|webmanifest)$/i;
const PUBLIC_PAGE = /^\/(?:en\/?)?(?:$|boutique(?:\/.*)?$|produit\/[^/]+\/?$|temoignages\/?$|conditions\/?$|confidentialite\/?$)/;

/** Clé de copie : l'adresse + les en-têtes qui changent la réponse de Next (navigation côté navigateur). */
async function cacheKey(url, request) {
  const key = new URL(url);
  const h = request.headers;
  const parts = [h.get("rsc") ?? "", h.get("next-router-prefetch") ?? "", h.get("next-router-segment-prefetch") ?? ""];
  const tree = h.get("next-router-state-tree");
  if (tree) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tree));
    parts.push(btoa(String.fromCharCode(...new Uint8Array(digest))).slice(0, 22));
  }
  key.searchParams.set("__relais", parts.join("|"));
  return new Request(key.toString(), { method: "GET" });
}

function isLoggedIn(request) {
  const cookie = request.headers.get("cookie") ?? "";
  return /(?:^|;\s*)sb-[^=]*-auth-token/.test(cookie);
}

/** Copie gardable : on retire ce qui est propre à un visiteur. */
function storable(res, seconds) {
  const copy = new Response(res.body, res);
  copy.headers.delete("set-cookie");
  copy.headers.set("cache-control", `public, max-age=${seconds}`);
  copy.headers.set("x-relais-stored", String(Date.now()));
  return copy;
}

async function forward(request, url, origin) {
  const target = new URL(url.pathname + url.search, origin);
  const headers = new Headers(request.headers);
  headers.set("x-public-host", url.hostname);
  headers.set("x-forwarded-proto", "https");
  headers.delete("host");

  const upstream = await fetch(
    new Request(target.toString(), {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      redirect: "manual",
      // nécessaire pour relayer un corps en flux
      duplex: "half",
    }),
  );

  // Les redirections de Render pointent vers son adresse : on les ramène sur le domaine public.
  const location = upstream.headers.get("location");
  if (!location) return upstream;
  const res = new Response(upstream.body, upstream);
  const loc = new URL(location, origin);
  if (loc.host === origin.host) {
    loc.protocol = "https:";
    loc.host = url.hostname;
    res.headers.set("location", loc.toString());
  }
  return res;
}

const worker = {
  async fetch(request, env, ctx) {
    const origin = new URL(env?.ORIGIN ?? "https://biomouaf-minceur.onrender.com");
    const publicHost = env?.PUBLIC_HOST ?? "biomouafsolution.com";
    const url = new URL(request.url);

    // www.domaine → domaine, pour une seule adresse partout (cookies de connexion compris)
    if (url.hostname === `www.${publicHost}`) {
      url.hostname = publicHost;
      return Response.redirect(url.toString(), 301);
    }

    const cache = globalThis.caches?.default;
    if (!cache || request.method !== "GET") return forward(request, url, origin);

    // 1. Fichiers statiques : copie longue, la même pour tout le monde.
    if (IMMUTABLE.test(url.pathname) || STATIC_FILE.test(url.pathname)) {
      const key = new Request(url.toString(), { method: "GET" });
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await forward(request, url, origin);
      if (res.status !== 200) return res;
      const keep = storable(res, IMMUTABLE.test(url.pathname) ? 31536000 : STATIC_SECONDS);
      ctx?.waitUntil(cache.put(key, keep.clone()));
      return keep;
    }

    // 2. Pages publiques, visiteurs non connectés : copie fraîche 60 s, puis servie en attendant la nouvelle.
    if (!PUBLIC_PAGE.test(url.pathname) || isLoggedIn(request)) return forward(request, url, origin);

    const key = await cacheKey(url, request);
    const refresh = async () => {
      const res = await forward(request, url, origin);
      if (res.status !== 200 || res.headers.has("location")) return res;
      const keep = storable(res, STALE_SECONDS);
      await cache.put(key, keep.clone());
      return keep;
    };

    const hit = await cache.match(key);
    if (hit) {
      const age = (Date.now() - Number(hit.headers.get("x-relais-stored") ?? 0)) / 1000;
      if (age > FRESH_SECONDS) ctx?.waitUntil(refresh().catch(() => {}));
      const out = new Response(hit.body, hit);
      out.headers.set("cache-control", "private, no-cache");
      out.headers.set("x-relais", age > FRESH_SECONDS ? "stale" : "hit");
      return out;
    }
    const res = await refresh();
    const out = new Response(res.body, res);
    out.headers.set("cache-control", "private, no-cache");
    out.headers.set("x-relais", "miss");
    return out;
  },
};

export default worker;
