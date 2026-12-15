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
});
