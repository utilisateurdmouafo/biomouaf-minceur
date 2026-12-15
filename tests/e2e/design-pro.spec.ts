import { expect, test } from "@playwright/test";
import { expectCardsPadded, expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test("Produits : recherche, filtre par espace, pastille, stock et espace sur chaque ligne", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  const rows = page.getByTestId("admin-product");
  const demo1 = rows.filter({ hasText: "Produit démo 1" });
  await expect(demo1.getByTestId("product-status")).toHaveText("Visible");
  await expect(demo1).toContainText("Stock :");
  await expect(demo1).toContainText("Biomouaf Minceur");

  await page.getByTestId("product-search").fill("demo 2"); // sans accent : trouve quand même
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Produit démo 2");
  await page.getByTestId("product-search").fill("");

  const [{ id: sante }] = await sql`select id from categories where slug = 'sante'`;
  await page.getByTestId("product-space-filter").selectOption(sante);
  await expect(rows).toHaveCount(0);
  await expect(page.getByText("Aucun produit ne correspond.")).toBeVisible();
  await page.getByTestId("product-space-filter").selectOption("");
  await expectNoHorizontalOverflow(page);
  await expectCardsPadded(page);
});

test("Le nom d'un produit tient sur 2 lignes au plus, sans déborder", async ({ page }) => {
  await sql`update products set name_fr = 'Produit démo 3 au nom vraiment très très long pour vérifier le retour à la ligne propre' where slug = 'produit-demo-3'`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  const name = page.getByTestId("admin-product").filter({ hasText: "Produit démo 3" }).locator("p").first();
  const { lines, clamp } = await name.evaluate((el) => ({ lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)), clamp: getComputedStyle(el).webkitLineClamp }));
  expect(clamp).toBe("2");
  expect(lines).toBeLessThanOrEqual(2);
  await expectNoHorizontalOverflow(page);
  await sql`update products set name_fr = ${"Produit démo 3 au nom un peu plus long pour tester l'affichage"} where slug = 'produit-demo-3'`;
});

test("Onglets pro : l'onglet actif est souligné, une flèche signale la suite et fait défiler", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  const nav = page.getByTestId("pro-nav");
  const current = nav.locator('[aria-current="page"]');
  await expect(current).toHaveText("Produits");
  const box = await current.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  const more = page.getByTestId("pro-nav-more");
  await expect(more).toBeVisible();
  const before = await nav.locator("[data-scroll-x]").evaluate((el) => el.scrollLeft);
  await more.click();
  await expect.poll(() => nav.locator("[data-scroll-x]").evaluate((el) => el.scrollLeft)).toBeGreaterThan(before);
});
