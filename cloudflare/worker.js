// Relais Cloudflare : les visiteurs arrivent sur le domaine public (ex. biomouafsolution.com),
// Cloudflare va chercher la page sur Render à leur place et la leur renvoie.
// Réglages (variables du Worker) : ORIGIN = adresse Render, PUBLIC_HOST = domaine public sans www.
const worker = {
  async fetch(request, env) {
    const origin = new URL(env?.ORIGIN ?? "https://biomouaf-minceur.onrender.com");
    const publicHost = env?.PUBLIC_HOST ?? "biomouafsolution.com";
    const url = new URL(request.url);

    // www.domaine → domaine, pour une seule adresse partout (cookies de connexion compris)
    if (url.hostname === `www.${publicHost}`) {
      url.hostname = publicHost;
      return Response.redirect(url.toString(), 301);
    }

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
  },
};

export default worker;
