import { expect, test, type Page } from "@playwright/test";
import { expectCardsPadded, expectNoHorizontalOverflow, login } from "./helpers";

/** Chaque page s'affiche sans débordement, sans erreur et sans clé de traduction manquante. */
async function visit(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto(path);
  expect(res?.status(), path).toBeLessThan(400);
  await expectNoHorizontalOverflow(page);
  await expectCardsPadded(page);
  const text = await page.locator("body").innerText();
  expect(text, `${path} : clé de traduction affichée`).not.toMatch(/\b(admin|pro|legal|notifications|orders|login|nav|home)\.[a-zA-Z]+\.?[a-zA-Z]*\b/);
  expect(errors, path).toEqual([]);
}

const PUBLIC = ["/", "/boutique", "/produit/produit-demo-1", "/panier", "/connexion", "/rendez-vous", "/confidentialite", "/conditions"];
const BY_ROLE: Record<string, string[]> = {
  "690000006": ["/compte", "/compte/messages", "/devis", "/notifications"],
  "690000003": ["/pro/boutique", "/pro/boutique/stock", "/pro/boutique/rendez-vous"],
  "690000004": ["/pro/livreur"],
  "690000001": ["/pro/dieteticien", "/pro/dieteticien/disponibilites", "/pro/dieteticien/clients", "/pro/devis"],
  "690000005": ["/pro/gerant/produits", "/pro/gerant/espaces", "/pro/gerant/equipe", "/pro/gerant/lieux", "/pro/gerant/zones", "/pro/gerant/reglages", "/pro/gerant/trafic"],
};

for (const locale of ["", "/en"]) {
  test(`pages publiques ${locale || "/fr"}`, async ({ page }) => {
    for (const p of PUBLIC) await visit(page, `${locale}${p === "/" && locale ? "" : p}`);
  });
  for (const [phone, paths] of Object.entries(BY_ROLE)) {
    test(`espace ${phone} ${locale || "/fr"}`, async ({ page }) => {
      await login(page, phone);
      for (const p of paths) await visit(page, `${locale}${p}`);
    });
  }
}
