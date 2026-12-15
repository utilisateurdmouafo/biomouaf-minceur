import { describe, expect, it } from "vitest";
import { publicOrigin, safeNext } from "@/lib/redirect";

describe("safeNext", () => {
  it("garde les chemins internes", () => {
    expect(safeNext("/rendez-vous")).toBe("/rendez-vous");
    expect(safeNext("/compte?x=1#devis")).toBe("/compte?x=1#devis");
  });
  it("refuse tout ce qui sort du site", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/%5Cevil.com".replace("%5C", "\\"), "https://evil.com", "evil", "", null]) expect(safeNext(bad)).toBeNull();
  });
});

describe("publicOrigin", () => {
  it("utilise l'hôte transmis par le proxy, pas l'adresse interne", () => {
    const h = new Headers({ host: "localhost:10000", "x-forwarded-host": "biomouaf-minceur.onrender.com", "x-forwarded-proto": "https" });
    expect(publicOrigin(h, "https://localhost:10000")).toBe("https://biomouaf-minceur.onrender.com");
  });
  it("derrière Cloudflare, garde le domaine public s'il est autorisé", () => {
    process.env.SITE_URL = "https://biomouaf-minceur.onrender.com";
    process.env.PUBLIC_HOSTS = "biomouafsolution.com, www.biomouafsolution.com";
    const h = new Headers({ host: "biomouaf-minceur.onrender.com", "x-public-host": "biomouafsolution.com" });
    expect(publicOrigin(h, "https://biomouaf-minceur.onrender.com")).toBe("https://biomouafsolution.com");
    // un domaine inconnu ne peut pas détourner la redirection
    const evil = new Headers({ host: "biomouaf-minceur.onrender.com", "x-public-host": "pirate.example" });
    expect(publicOrigin(evil, "https://biomouaf-minceur.onrender.com")).toBe("https://biomouaf-minceur.onrender.com");
    delete process.env.SITE_URL;
    delete process.env.PUBLIC_HOSTS;
  });
  it("en local, garde http://localhost:3000", () => {
    expect(publicOrigin(new Headers({ host: "localhost:3000" }), "http://localhost:3000")).toBe("http://localhost:3000");
  });
});

describe("canonicalRedirect", () => {
  const env = { SITE_URL: "https://biomouafsolution.com", PUBLIC_HOSTS: "biomouafsolution.com,www.biomouafsolution.com" };
  const req = (host: string, path: string, extra: Record<string, string> = {}) => ({ headers: new Headers({ host, ...extra }), path });
  it("envoie les visiteurs directs d'onrender vers le domaine public, chemin et paramètres compris", async () => {
    const { canonicalRedirect } = await import("@/lib/redirect");
    expect(canonicalRedirect(req("biomouaf-minceur.onrender.com", "/fr/boutique?espace=sante"), env)).toBe("https://biomouafsolution.com/fr/boutique?espace=sante");
    expect(canonicalRedirect(req("localhost:10000", "/_next/static/a.js", { "x-forwarded-host": "biomouaf-minceur.onrender.com" }), env)).toBe("https://biomouafsolution.com/_next/static/a.js");
  });
  it("laisse passer le relais Cloudflare (pas de boucle), la vérification de santé et le travail en local", async () => {
    const { canonicalRedirect } = await import("@/lib/redirect");
    expect(canonicalRedirect(req("biomouaf-minceur.onrender.com", "/fr", { "x-public-host": "biomouafsolution.com" }), env)).toBeNull();
    expect(canonicalRedirect(req("biomouaf-minceur.onrender.com", "/api/sante"), env)).toBeNull();
    expect(canonicalRedirect(req("localhost:3000", "/fr"), env)).toBeNull();
    expect(canonicalRedirect(req("biomouaf-minceur.onrender.com", "/fr"), { SITE_URL: "https://biomouaf-minceur.onrender.com", PUBLIC_HOSTS: "" })).toBeNull();
  });
  it("un faux en-tête de relais avec un domaine inconnu est quand même redirigé", async () => {
    const { canonicalRedirect } = await import("@/lib/redirect");
    expect(canonicalRedirect(req("biomouaf-minceur.onrender.com", "/fr", { "x-public-host": "pirate.example" }), env)).toBe("https://biomouafsolution.com/fr");
  });
});
