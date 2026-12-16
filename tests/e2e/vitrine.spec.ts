import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login, openMenu } from "./helpers";
import { sql } from "./db";

test.afterEach(async () => {
  await sql`update products set promo_percent = 0, is_top = false where slug in ('produit-demo-1', 'produit-demo-2', 'produit-demo-3')`;
  await sql`update settings set featured_product_id = null, announcement_fr = 'Livraison partout au Cameroun · Retrait à Yaoundé'`;
});

test("barre collante : logo, panier, cloche et menu ; ni EN ni Espace pro dans la barre", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByTestId("site-header");
  await expect(bar).toBeVisible();
  expect(Math.round((await bar.boundingBox())!.height)).toBeGreaterThanOrEqual(58);
  await expect(bar.getByTestId("cart-link")).toBeVisible();
  await expect(bar.getByTestId("bell")).toBeVisible();
  await expect(bar.getByTestId("menu-button")).toBeVisible();
  await expect(bar.getByText("EN", { exact: true })).toHaveCount(0);
  await expect(bar.getByText("Espace pro")).toHaveCount(0);
  await page.mouse.wheel(0, 600);
  await expect(bar).toHaveAttribute("data-scrolled", "true");
  await expect(bar).toBeInViewport();
});

test("menu : s'ouvre à droite, garde le focus, se ferme par la croix, Échap ou le fond", async ({ page }) => {
  await page.goto("/");
  let menu = await openMenu(page);
  const box = (await menu.boundingBox())!;
  const width = page.viewportSize()!.width;
  expect(box.x + box.width).toBeGreaterThanOrEqual(width - 1);
  await expect(menu.getByRole("link", { name: "Prendre rendez-vous" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Demander un devis" })).toBeVisible();
  await expect(menu.getByTestId("menu-space")).toHaveCount(5);
  await expect(menu.getByTestId("menu-login")).toBeVisible();
  await expect(menu.getByTestId("menu-pro")).toHaveCount(0);
  await expect(menu.getByTestId("locale-fr")).toBeVisible();
  await expect(menu.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /wa\.me\/237/);
  await expect(menu.getByTestId("menu-close")).toBeFocused();
  for (let i = 0; i < 25; i++) await page.keyboard.press("Tab"); // le focus ne sort jamais du menu
  expect(await page.evaluate(() => !!document.activeElement?.closest("#site-menu"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("data-open", "true");
  await expect(page.getByTestId("menu-button")).toBeFocused();

  menu = await openMenu(page);
  await page.getByTestId("menu-backdrop").click({ position: { x: 10, y: 300 } });
  await expect(menu).not.toHaveAttribute("data-open", "true");
  menu = await openMenu(page);
  await menu.getByTestId("menu-close").click();
  await expect(menu).not.toHaveAttribute("data-open", "true");
  await expectNoHorizontalOverflow(page);
});

test("menu d'un membre de l'équipe : Espace pro, pas « Se connecter »", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/");
  const menu = await openMenu(page);
  await expect(menu.getByTestId("menu-pro")).toBeVisible();
  await expect(menu.getByTestId("menu-login")).toHaveCount(0);
});

test("promos : pastille avec le nombre, filtre partageable dans l'adresse, un seul badge, tri par prix", async ({ page }) => {
  await sql`update products set promo_percent = 20 where slug = 'produit-demo-1'`;
  await sql`update products set is_top = true where slug = 'produit-demo-3'`;
  await page.goto("/boutique");
  const promos = page.locator("[data-testid=shop-filter][data-filter=promos]");
  await expect(promos).toContainText("1");
  await promos.click();
  await expect(page).toHaveURL(/filtre=promos/);
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await expect(page.getByTestId("shop-count")).toHaveText("1 article");
  const card = page.getByTestId("product-card").first();
  await expect(card.getByTestId("badge-promo")).toHaveText("-20 %");
  await expect(card.locator("[data-testid^=badge-]")).toHaveCount(1);
  await expect(card.getByTestId("old-price")).toContainText("12 500");
  await expectNoHorizontalOverflow(page);

  // le lien partagé ouvre directement le bon filtre
  await page.goto("/boutique?filtre=promos");
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await page.goto("/boutique?tri=prix-croissant");
  await expect(page.getByTestId("shop-sort")).toHaveValue("prix-croissant");
  const first = (await page.getByTestId("product-card").getByTestId("price").allTextContents()).map((p) => Number(p.split("FCFA")[0].replace(/\D/g, "")));
  expect(first).toEqual([...first].sort((a, b) => a - b));
  await page.getByTestId("shop-sort").selectOption("prix-decroissant");
  await expect(page).toHaveURL(/tri=prix-decroissant/);

  // menu : lien Promos avec le nombre
  const menu = await openMenu(page);
  await expect(menu.getByTestId("menu-promos")).toContainText("1");
});

test("accueil : bandeau du gérant, bannière « En promo », 3 cartes de confiance, puis espaces et produits", async ({ page }) => {
  await sql`update products set promo_percent = 30 where slug = 'produit-demo-2'`;
  await sql`update settings set announcement_fr = 'Livraison offerte ce week-end'`;
  await page.goto("/");
  await expect(page.getByTestId("announcement")).toHaveText("Livraison offerte ce week-end");
  const banner = page.getByTestId("banner");
  await expect(banner.getByTestId("banner-kicker")).toHaveText(/en promo/i);
  await expect(banner).toContainText("Produit démo 2");
  await expect(banner.getByTestId("banner-cta")).toHaveText("Découvrir");
  await expect(page.getByTestId("trust").locator("li")).toHaveCount(3);
  await expect(page.getByTestId("space-card")).toHaveCount(5);
  await expect(page.getByTestId("shop-section")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await banner.getByTestId("banner-cta").click();
  await expect(page).toHaveURL(/produit\/produit-demo-2/);
});

test("le gérant change le bandeau et le produit de la bannière dans Réglages", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/reglages");
  const form = page.getByTestId("showcase-form");
  await form.getByTestId("announcement-fr").fill("Nouveautés chaque semaine");
  await form.getByTestId("featured-product").selectOption({ label: "Produit démo 3 au nom un peu plus long pour tester l'affichage" });
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByRole("status")).toContainText("Enregistré");
  await expectNoHorizontalOverflow(page);
  await page.goto("/");
  await expect(page.getByTestId("announcement")).toHaveText("Nouveautés chaque semaine");
  await expect(page.getByTestId("banner")).toContainText("Produit démo 3");
  await expect(page.getByTestId("banner-kicker")).toHaveText(/à la une/i);
});

test("menu : un espace choisi depuis la boutique filtre bien la grille, le menu se ferme tout de suite", async ({ page }) => {
  await page.goto("/boutique");
  const all = await page.getByTestId("product-card").count();
  const menu = await openMenu(page);
  await menu.getByTestId("menu-promos").click();
  await expect(page.getByTestId("site-menu")).not.toHaveAttribute("data-open", "true");
  await expect(page).toHaveURL(/filtre=promos/);
  await expect.poll(() => page.getByTestId("product-card").count()).toBeLessThan(all);
  const promos = await page.getByTestId("product-card").count();
  const menu2 = await openMenu(page);
  await menu2.getByTestId("menu-space").first().click();
  await expect(page).not.toHaveURL(/filtre=promos/);
  await expect.poll(() => page.getByTestId("product-card").count()).not.toBe(promos);
});

test("menu : « Se déconnecter » pour un compte connecté", async ({ page }) => {
  await login(page, "690000006");
  const menu = await openMenu(page);
  await menu.getByTestId("menu-logout").click();
  await expect(page).toHaveURL(/\/$/);
  const menu2 = await openMenu(page);
  await expect(menu2.getByTestId("menu-login")).toBeVisible();
  await expect(menu2.getByTestId("menu-logout")).toHaveCount(0);
});
