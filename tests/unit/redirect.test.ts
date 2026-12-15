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
    const h = new Headers({ host: "localhost:10000", "x-forwarded-host": "biomouaf-solution.onrender.com", "x-forwarded-proto": "https" });
    expect(publicOrigin(h, "https://localhost:10000")).toBe("https://biomouaf-solution.onrender.com");
  });
  it("en local, garde http://localhost:3000", () => {
    expect(publicOrigin(new Headers({ host: "localhost:3000" }), "http://localhost:3000")).toBe("http://localhost:3000");
  });
});
