import { describe, expect, it, vi } from "vitest";
import worker from "../../cloudflare/worker.js";

const env = { ORIGIN: "https://biomouaf-minceur.onrender.com", PUBLIC_HOST: "biomouafsolution.com" };

function withFetch(res: Response) {
  const spy = vi.fn(async (req: Request) => (void req, res));
  vi.stubGlobal("fetch", spy);
  return spy;
}

describe("Worker Cloudflare", () => {
  it("relaie la page vers Render en gardant le chemin, la requête, et le domaine public", async () => {
    const spy = withFetch(new Response("ok", { status: 200 }));
    const res = await worker.fetch(new Request("https://biomouafsolution.com/boutique?espace=fitness", { headers: { cookie: "sb=1" } }), env);
    expect(res.status).toBe(200);
    const sent = spy.mock.calls[0][0] as Request;
    expect(sent.url).toBe("https://biomouaf-minceur.onrender.com/boutique?espace=fitness");
    expect(sent.headers.get("x-public-host")).toBe("biomouafsolution.com");
    expect(sent.headers.get("x-forwarded-proto")).toBe("https");
    expect(sent.headers.get("cookie")).toBe("sb=1");
    expect(sent.redirect).toBe("manual");
  });

  it("envoie www vers l'adresse sans www", async () => {
    withFetch(new Response("x"));
    const res = await worker.fetch(new Request("https://www.biomouafsolution.com/panier?a=1"), env);
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://biomouafsolution.com/panier?a=1");
  });

  it("réécrit les redirections de Render vers le domaine public et garde les cookies", async () => {
    const h = new Headers({ location: "https://biomouaf-minceur.onrender.com/connexion?next=%2Fcompte" });
    h.append("set-cookie", "a=1; Path=/; HttpOnly");
    h.append("set-cookie", "b=2; Path=/");
    withFetch(new Response(null, { status: 307, headers: h }));
    const res = await worker.fetch(new Request("https://biomouafsolution.com/compte"), env);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://biomouafsolution.com/connexion?next=%2Fcompte");
    expect(res.headers.getSetCookie()).toEqual(["a=1; Path=/; HttpOnly", "b=2; Path=/"]);
  });

  it("transmet les envois de formulaire (POST) avec leur contenu", async () => {
    const spy = withFetch(new Response("ok"));
    await worker.fetch(new Request("https://biomouafsolution.com/pro/gerant/espaces", { method: "POST", body: "x=1", headers: { origin: "https://biomouafsolution.com" } }), env);
    const sent = spy.mock.calls[0][0] as Request;
    expect(sent.method).toBe("POST");
    expect(await sent.text()).toBe("x=1");
    expect(sent.headers.get("origin")).toBe("https://biomouafsolution.com");
  });

  describe("copies au plus près du visiteur (rapidité)", () => {
    function fakeCache() {
      const store = new Map<string, Response>();
      const cache = {
        match: async (r: Request) => store.get(r.url)?.clone(),
        put: async (r: Request, res: Response) => void store.set(r.url, res),
      };
      vi.stubGlobal("caches", { default: cache });
      return store;
    }
    const ctx = () => { const jobs: Promise<unknown>[] = []; return { jobs, waitUntil: (p: Promise<unknown>) => void jobs.push(p) }; };
    const page = (body = "page") => new Response(body, { status: 200, headers: { "set-cookie": "NEXT_LOCALE=fr; Path=/", "content-type": "text/html" } });

    it("une page publique est gardée : la 2e visite ne réveille pas Render, et aucun cookie n'est recopié", async () => {
      fakeCache();
      const spy = vi.fn(async () => page()); vi.stubGlobal("fetch", spy);
      const c = ctx();
      const first = await worker.fetch(new Request("https://biomouafsolution.com/boutique"), env, c);
      await Promise.all(c.jobs);
      expect(first.headers.get("x-relais")).toBe("miss");
      const second = await worker.fetch(new Request("https://biomouafsolution.com/boutique"), env, c);
      expect(second.headers.get("x-relais")).toBe("hit");
      expect(await second.text()).toBe("page");
      expect(second.headers.get("set-cookie")).toBeNull();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("une copie de plus de 60 s est servie tout de suite, et une nouvelle est préparée en arrière-plan", async () => {
      const store = fakeCache();
      const old = new Response("ancienne", { headers: { "x-relais-stored": String(Date.now() - 120_000) } });
      const spy = vi.fn(async () => page("nouvelle")); vi.stubGlobal("fetch", spy);
      const c = ctx();
      await worker.fetch(new Request("https://biomouafsolution.com/"), env, c); // remplit la clé
      const key = [...store.keys()][0];
      store.set(key, old);
      const res = await worker.fetch(new Request("https://biomouafsolution.com/"), env, c);
      expect(await res.text()).toBe("ancienne");
      expect(res.headers.get("x-relais")).toBe("stale");
      await Promise.all(c.jobs);
      expect(await (await store.get(key))!.clone().text()).toBe("nouvelle");
    });

    it("visiteur connecté, espace pro, panier, compte et API : toujours en direct", async () => {
      fakeCache();
      const spy = vi.fn(async () => page()); vi.stubGlobal("fetch", spy);
      const logged = { cookie: "sb-fziexxekypplprpfidqf-auth-token=abc" };
      for (const [path, headers] of [["/boutique", logged], ["/pro/commandes", {}], ["/panier", {}], ["/compte", {}], ["/api/sante", {}], ["/boutique", logged]] as const) {
        const res = await worker.fetch(new Request(`https://biomouafsolution.com${path}`, { headers }), env, ctx());
        expect(res.headers.get("x-relais")).toBeNull();
      }
      expect(spy).toHaveBeenCalledTimes(6);
    });

    it("la navigation interne de Next (rsc) a sa propre copie, distincte de la page", async () => {
      fakeCache();
      const spy = vi.fn(async () => page()); vi.stubGlobal("fetch", spy);
      const c = ctx();
      await worker.fetch(new Request("https://biomouafsolution.com/produit/the"), env, c);
      await Promise.all(c.jobs);
      const rsc = await worker.fetch(new Request("https://biomouafsolution.com/produit/the", { headers: { rsc: "1" } }), env, c);
      expect(rsc.headers.get("x-relais")).toBe("miss");
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it("les fichiers statiques (JS, images) sont gardés longtemps", async () => {
      fakeCache();
      const spy = vi.fn(async () => new Response("js", { status: 200 })); vi.stubGlobal("fetch", spy);
      const c = ctx();
      const a = await worker.fetch(new Request("https://biomouafsolution.com/_next/static/chunks/a.js"), env, c);
      await Promise.all(c.jobs);
      expect(a.headers.get("cache-control")).toBe("public, max-age=31536000");
      await worker.fetch(new Request("https://biomouafsolution.com/_next/static/chunks/a.js"), env, c);
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});
