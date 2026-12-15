import { test } from "@playwright/test";
import { login } from "./helpers";

/** Captures 360 px de toutes les pages client et pro (lancé seulement avec CAPTURES=dossier). */
const OUT = process.env.CAPTURES;
const PAGES: Record<string, string[]> = {
  "": ["/", "/boutique", "/produit/produit-demo-1", "/panier", "/connexion", "/rendez-vous"],
  "690000006": ["/compte", "/compte/messages", "/devis", "/notifications"],
  "690000003": ["/pro/boutique", "/pro/boutique/stock", "/pro/boutique/rendez-vous"],
  "690000004": ["/pro/livreur"],
  "690000001": ["/pro/dieteticien", "/pro/dieteticien/disponibilites", "/pro/dieteticien/clients", "/pro/devis"],
  "690000005": ["/pro/gerant/produits", "/pro/gerant/produits/00000000-0000-0000-0000-0000000000f1", "/pro/gerant/espaces", "/pro/gerant/equipe", "/pro/gerant/lieux", "/pro/gerant/zones", "/pro/gerant/reglages"],
};

test.describe("captures", () => {
  test.skip(!OUT, "CAPTURES non défini");
  test.use({ deviceScaleFactor: 2 });
  for (const [phone, paths] of Object.entries(PAGES)) {
    test(`captures ${phone || "public"}`, async ({ page }) => {
      if (phone) await login(page, phone);
      for (const p of paths) {
        await page.goto(p);
        await page.waitForTimeout(400);
        const name = (p === "/" ? "accueil" : p.slice(1).replace(/\//g, "_").replace(/0{6,}/g, "")) + ".png";
        await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
        if (p === "/pro/gerant/produits" && (await page.getByTestId("add-product").count())) {
          await page.getByTestId("add-product").click();
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${OUT}/pro_gerant_produits_panneau.png` });
          await page.keyboard.press("Escape");
        }
      }
    });
  }
});
