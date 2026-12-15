import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test.afterEach(async () => {
  await sql`update products set is_new = false, promo_percent = 0 where slug = 'produit-demo-2'`;
});

test("le gérant met un produit en Promo -25 % et Nouveau : badges, prix barré, prix réduit au panier", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits/00000000-0000-0000-0000-0000000000f2");
  const form = page.getByTestId("product-form");
  await form.getByLabel("Nouveau").check();
  await form.getByTestId("promo-toggle").check();
  await form.getByLabel("Réduction").fill("25");
  await expect(form.getByTestId("promo-preview")).toContainText("6 000");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByRole("status")).toContainText("Enregistré");
  const [row] = await sql`select is_new, promo_percent, sale_price_fcfa from products where slug = 'produit-demo-2'`;
  expect(row).toEqual({ is_new: true, promo_percent: 25, sale_price_fcfa: 6000 });

  await page.goto("/boutique");
  const card = page.getByTestId("product-card").filter({ hasText: "Produit démo 2" });
  await expect(card.getByTestId("badge-promo")).toHaveText("-25 %");
  await expect(card.getByTestId("badge-new")).toHaveCount(0); // un seul badge : la promo passe avant « Nouveau »
  await expect(card.getByTestId("price")).toContainText("6 000");
  await expect(card.getByTestId("old-price")).toContainText("8 000");
  await expectNoHorizontalOverflow(page);
  await card.getByRole("button", { name: "Ajouter au panier" }).click();
  await page.goto("/panier");
  await expect(page.locator("main")).toContainText("6 000");
  await expect(page.locator("main")).not.toContainText("8 000");
});

test("un panier rempli avant la promo affiche le nouveau prix", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("cart:v1", JSON.stringify([{ productId: "00000000-0000-0000-0000-0000000000f2", slug: "produit-demo-2", name: "Produit démo 2", priceFcfa: 8000, image: null, qty: 2 }])));
  await sql`update products set promo_percent = 50 where slug = 'produit-demo-2'`;
  await page.goto("/panier");
  await expect(page.locator("main")).toContainText("8 000"); // 2 × 4 000
  await expect(page.locator("main")).not.toContainText("16 000");
});

test("création d'un produit avec Nouveau et Promo depuis le panneau", async ({ page }) => {
  const name = `Promo neuf ${Date.now()}`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  await page.getByTestId("add-product").click();
  const form = page.getByTestId("new-product");
  await form.locator('input[name="name_fr"]').fill(name);
  await form.locator('input[name="price_fcfa"]').fill("10000");
  await form.getByLabel("Nouveau").check();
  await form.getByTestId("promo-toggle").check();
  await form.getByLabel("Réduction").fill("30");
  await expect(form.getByTestId("promo-preview")).toContainText("7 000");
  await expectNoHorizontalOverflow(page);
  await form.getByRole("button", { name: "Créer" }).click();
  await expect(page).toHaveURL(/\/pro\/gerant\/produits\/[0-9a-f-]{36}/);
  const [row] = await sql`select is_new, promo_percent, sale_price_fcfa from products where name_fr = ${name}`;
  expect(row).toEqual({ is_new: true, promo_percent: 30, sale_price_fcfa: 7000 });
});
