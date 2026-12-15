import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";

test("accueil à 360 px sans débordement, en FR puis en EN", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("link", { name: "Prendre rendez-vous" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByTestId("locale-switch").click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: "Book an appointment" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("connexion par numéro : un nouveau numéro devient un compte client", async ({ page }) => {
  await login(page, "6 90 00 00 09");
  await expect(page).toHaveURL(/\/compte/);
  await expect(page.getByTestId("account-link")).toBeVisible();
});

test("le même numéro écrit autrement retrouve le même compte", async ({ page, context }) => {
  await login(page, "690000008");
  await expect(page.getByTestId("account-link")).toBeVisible();
  await context.clearCookies();
  await page.waitForTimeout(6_000); // un code par numéro toutes les 5 s au plus
  await login(page, "+237 690 00 00 08");
  await expect(page.getByTestId("account-link")).toBeVisible();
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
