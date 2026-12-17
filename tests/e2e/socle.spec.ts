import { expect, test } from "@playwright/test";
import { sql } from "./db";
import { expectNoHorizontalOverflow, expectSignedIn, login, openMenu } from "./helpers";

test("accueil à 360 px sans débordement, en FR puis en EN", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expectNoHorizontalOverflow(page);
  let menu = await openMenu(page);
  await expect(menu.getByRole("link", { name: "Prendre rendez-vous" })).toBeVisible();

  await menu.getByTestId("locale-en").click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  menu = await openMenu(page);
  await expect(menu.getByRole("link", { name: "Book an appointment" })).toBeVisible();
  await menu.getByTestId("menu-close").click();
  await expectNoHorizontalOverflow(page);
});

test("connexion par numéro : un nouveau numéro devient un compte client, son nom est demandé une seule fois", async ({ page, context }) => {
  await sql`update profiles set full_name = '' where phone = '+237690000009'`;
  await page.goto("/connexion");
  await page.locator('input[name="phone"]').fill("6 90 00 00 09");
  await page.getByRole("button", { name: /recevoir le code/i }).click();
  await page.locator('input[name="code"]').fill("123456");
  await page.getByRole("button", { name: /valider/i }).click();
  await expect(page).toHaveURL(/\/bienvenue/);
  await expectNoHorizontalOverflow(page);
  await page.locator('input[name="full_name"]').fill("Aïcha Mballa");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  // après la connexion : l'accueil (choix de Dario, 17/12)
  await expect(page).toHaveURL((url) => url.pathname === "/" || url.pathname === "/fr");
  await page.goto("/compte");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Aïcha Mballa");
  await expectSignedIn(page);
  // seconde connexion : plus de question
  await context.clearCookies();
  await page.waitForTimeout(6_000);
  await page.goto("/connexion");
  await page.locator('input[name="phone"]').fill("690000009");
  await page.getByRole("button", { name: /recevoir le code/i }).click();
  await page.locator('input[name="code"]').fill("123456");
  await page.getByRole("button", { name: /valider/i }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/" || url.pathname === "/fr");
});

test("le même numéro écrit autrement retrouve le même compte", async ({ page, context }) => {
  await login(page, "690000008");
  await expectSignedIn(page);
  await context.clearCookies();
  await page.waitForTimeout(6_000); // un code par numéro toutes les 5 s au plus
  await login(page, "+237 690 00 00 08");
  await expectSignedIn(page);
});


test("Render vérifie la santé du site par une adresse légère, sans base de données", async ({ request }) => {
  const r = await request.get("/api/sante");
  expect(r.status()).toBe(200);
  expect(await r.json()).toEqual({ ok: true });
});

test("les photos sont servies telles quelles (déjà en WebP 1200 px), sans recalcul par le serveur", async ({ page }) => {
  await page.goto("/");
  const src = await page.getByTestId("product-card").first().locator("img").first().getAttribute("src");
  expect(src).not.toContain("/_next/image");
});
