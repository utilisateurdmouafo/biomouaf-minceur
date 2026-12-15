import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

const plain = (s: string | null) => (s ?? "").replace(/ | /g, " ");

async function swipeLeft(page: Page, gallery: Locator) {
  await gallery.scrollIntoViewIfNeeded();
  const box = (await gallery.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.85, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 5 });
  await page.mouse.move(box.x + box.width * 0.1, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
}

test("un visiteur non connecté voit la grille, 2 produits par ligne, et glisse les photos sur la carte", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("banner")).toBeVisible();
  const cards = page.getByTestId("product-card");
  await expect(cards.first()).toBeVisible();
  const [a, b, c] = await Promise.all([0, 1, 2].map((i) => cards.nth(i).boundingBox()));
  expect(Math.round(a!.y)).toBe(Math.round(b!.y)); // 2 par ligne
  expect(c!.y).toBeGreaterThan(a!.y);
  await expectNoHorizontalOverflow(page);

  const card = cards.filter({ hasText: "Produit démo 1" });
  await expect(card.getByTestId("price")).toHaveText(/12.500.FCFA/);
  expect(plain(await card.getByTestId("price").textContent())).toBe("12 500 FCFA");
  const gallery = card.getByTestId("gallery");
  await swipeLeft(page, gallery);
  await swipeLeft(page, gallery);
  await expect(gallery).toHaveAttribute("data-selected", "2");
  await expect(page).toHaveURL(/\/$/); // glisser n'ouvre pas la fiche
});

test("la fiche d'un produit à 3 photos permet de glisser jusqu'à la 3e, puis d'ajouter au panier", async ({ page }) => {
  await page.goto("/produit/produit-demo-1");
  await expect(page.getByRole("heading", { name: "Produit démo 1" })).toBeVisible();
  const gallery = page.getByTestId("gallery");
  await swipeLeft(page, gallery);
  await swipeLeft(page, gallery);
  await expect(gallery).toHaveAttribute("data-selected", "2");
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByTestId("cart-count")).toHaveText("1");
});

test("ajouter au panier depuis la grille sans être connecté", async ({ page }) => {
  await page.goto("/boutique");
  await page.getByTestId("product-card").first().getByRole("button", { name: "Ajouter au panier" }).click();
  await page.getByTestId("product-card").nth(1).getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByTestId("cart-count")).toHaveText("2");
  await page.reload();
  await expect(page.getByTestId("cart-count")).toHaveText("2"); // gardé dans le navigateur
});

test("la fiche est traduite en anglais", async ({ page }) => {
  await page.goto("/en/produit/produit-demo-1");
  await expect(page.getByRole("heading", { name: "Demo product 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeVisible();
});
