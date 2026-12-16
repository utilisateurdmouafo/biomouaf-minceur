import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";

test("guide : le gérant voit tous les sujets avec exemple et arrive sur la bonne page", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/guide");
  const topics = page.getByTestId("guide-topic");
  await expect(topics).toHaveCount(12);
  await expectNoHorizontalOverflow(page);
  const product = page.locator('[data-testid="guide-topic"][data-key="product"]');
  await product.locator("summary").click();
  await expect(product.getByText("Nouveau produit").first()).toBeVisible();
  await expect(product.getByText("Exemple")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await product.getByTestId("guide-open").click();
  await expect(page).toHaveURL(/\/pro\/gerant\/produits$/);
});

test("guide : le livreur ne voit que ce qui le concerne, l'onglet Guide est dans son menu", async ({ page }) => {
  await login(page, "690000004");
  await page.goto("/pro/livreur");
  await page.getByRole("link", { name: "Guide" }).click();
  await expect(page).toHaveURL(/\/pro\/guide$/);
  await expect(page.getByTestId("guide-topic")).toHaveCount(1);
  await expect(page.getByText("Je suis en route").first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
