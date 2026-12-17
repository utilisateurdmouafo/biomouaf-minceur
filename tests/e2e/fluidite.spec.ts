import { expect, test } from "@playwright/test";
import { sql } from "./db";
import { login, openMenu } from "./helpers";

test("changer d'espace dans la boutique est instantané : aucune page rechargée", async ({ page }) => {
  const [{ id }] = await sql`select id from categories where slug = 'sante'`;
  await sql`update products set category_id = ${id} where slug = 'produit-demo-2'`;
  await page.goto("/boutique");
  const [{ n: all }] = await sql`select count(*)::int as n from products where active`;
  await expect(page.getByTestId("product-card")).toHaveCount(all);
  const documents: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/boutique") && (r.resourceType() === "document" || r.headers()["rsc"])) documents.push(r.url()); }); // les préchargements des autres pages sont voulus
  await page.getByTestId("shop-filter").filter({ hasText: "Biomouaf Santé" }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await expect(page.locator("[data-testid=shop-filter][aria-current=page]")).toHaveText("Biomouaf Santé");
  await expect(page).toHaveURL(/filtre=sante/);
  await page.getByRole("link", { name: "Tous", exact: true }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(all);
  expect(documents).toEqual([]);
  await sql`update products set category_id = (select id from categories where slug = 'minceur') where slug = 'produit-demo-2'`;
});

test("ajouter au panier affiche une petite confirmation et met à jour le panier", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("product-card").first().getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByTestId("toast")).toContainText("Ajouté au panier");
  await expect(page.getByTestId("toast")).toBeHidden({ timeout: 4000 });
});

test("chaque page apparaît en douceur, partout sur le site, pas seulement à l'accueil", async ({ page }) => {
  await page.goto("/");
  const fadeOf = () => page.getByTestId("page-fade").evaluate((el) => getComputedStyle(el).animationName);
  expect(await fadeOf()).toBe("fade-in");
  const marker = await page.getByTestId("page-fade").evaluate((el) => { (el as HTMLElement).dataset.old = "1"; return true; });
  expect(marker).toBe(true);
  const menu = await openMenu(page);
  await menu.getByRole("link", { name: "Prendre rendez-vous" }).click();
  await expect(page).toHaveURL(/rendez-vous/);
  // Nouvelle page = nouveau bloc animé (l'ancien a été remplacé)
  await expect(page.locator('[data-testid="page-fade"][data-old="1"]')).toHaveCount(0);
  expect(await fadeOf()).toBe("fade-in");
});

test("les boutons s'enfoncent légèrement au toucher sur toutes les pages", async ({ page }) => {
  await page.goto("/devis");
  const transition = await page.locator(".btn-primary").first().evaluate((el) => getComputedStyle(el).transitionProperty);
  expect(transition).toContain("transform");
});

test("l'admin confirme chaque enregistrement par une petite bulle", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/espaces");
  const form = page.getByTestId("space-form").first();
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("toast")).toContainText("Enregistré");
});
