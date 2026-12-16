import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

for (const [path, title] of [["/confidentialite", "Politique de confidentialité"], ["/conditions", "Conditions d'utilisation"], ["/en/confidentialite", "Privacy policy"], ["/en/conditions", "Terms of use"]]) {
  test(`page publique ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText("biomouafm@gmail.com").first()).toBeVisible();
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
