import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

for (const [path, title] of [["/confidentialite", "Politique de confidentialité"], ["/conditions", "Conditions d'utilisation"], ["/en/confidentialite", "Privacy policy"], ["/en/conditions", "Terms of use"]]) {
  test(`page publique ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText("contact@biomouafsolution.com").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}

test("liens vers les pages légales en bas de l'accueil", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Confidentialité" }).click();
  await expect(page).toHaveURL(/\/confidentialite$/);
});

test("la raison sociale exacte BIOMOUAF SOLUTION figure en bas de chaque page (vérification Meta)", async ({ page }) => {
  for (const path of ["/", "/boutique", "/conditions"]) {
    await page.goto(path);
    await expect(page.getByTestId("legal-name")).toContainText("BIOMOUAF SOLUTION");
    await expect(page.getByTestId("legal-name")).toContainText("RCCM RC/YAO/2022/A/311");
  }
});

test("le pied de page donne les deux boutiques avec leur numéro", async ({ page }) => {
  await page.goto("/");
  const shops = page.getByTestId("footer-shop");
  await expect(shops).toHaveCount(2);
  await expect(shops.nth(0)).toContainText("Odza");
  await expect(shops.nth(0).getByRole("link")).toHaveAttribute("href", "tel:+237674132043");
  await expect(shops.nth(1)).toContainText("Bonamoussadi");
  await expect(shops.nth(1).getByRole("link")).toHaveAttribute("href", "tel:+237673791234");
});

test("le bloc Contact du pied de page donne ce que Meta vérifie : nom légal, ville, téléphone, e-mail du domaine", async ({ page }) => {
  await page.goto("/");
  const c = page.getByTestId("footer-contact");
  await expect(c).toContainText("BIOMOUAF SOLUTION");
  await expect(c).toContainText("Yaoundé");
  await expect(c.getByRole("link", { name: /6 94 25 37 17/ })).toHaveAttribute("href", "tel:+237694253717");
  await expect(c.getByRole("link", { name: "contact@biomouafsolution.com" })).toHaveAttribute("href", "mailto:contact@biomouafsolution.com");
  await expect(c).not.toContainText("gmail");
  await expectNoHorizontalOverflow(page);
});
