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
