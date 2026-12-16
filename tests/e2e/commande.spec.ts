import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";

async function addFirstProducts(page: Page, n: number) {
  await page.goto("/");
  for (let i = 0; i < n; i++) await page.getByTestId("product-card").nth(i).getByRole("button", { name: "Ajouter au panier" }).click();
}

test("commande en livraison jusqu'au statut « paiement à vérifier »", async ({ page }) => {
  await addFirstProducts(page, 1);
  await page.getByTestId("cart-link").click();
  await expect(page.getByTestId("cart-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Plus" }).click();
  await expect(page.getByTestId("qty")).toHaveText("2");
  await page.getByRole("link", { name: "Se connecter pour commander" }).click();

  await page.locator('input[name="phone"]').fill("690000007");
  await page.getByRole("button", { name: "Recevoir le code" }).click();
  await page.locator('input[name="code"]').fill("123456");
  await page.getByRole("button", { name: "Valider" }).click();
  // première connexion : le nom est demandé, puis retour au panier
  await page.waitForURL(/\/bienvenue|\/panier/);
  if (page.url().includes("/bienvenue")) {
    await page.locator('input[name="full_name"]').fill("Cliente Test");
    await page.getByRole("button", { name: "Enregistrer" }).click();
  }
  await page.waitForURL(/\/panier/);
  await expect(page.getByTestId("cart-item")).toHaveCount(1); // panier conservé après connexion

  await page.getByRole("button", { name: "Commander" }).click();
  await page.locator('select[name="city"]').selectOption("Yaoundé");
  await page.locator('select[name="quarter"]').selectOption({ label: /Odza/ } as never).catch(async () => {
    const value = await page.locator('select[name="quarter"] option', { hasText: "Odza" }).getAttribute("value");
    await page.locator('select[name="quarter"]').selectOption(value!);
  });
  await page.locator('textarea[name="address"]').fill("Après la pharmacie, portail vert");
  await page.locator('input[name="name"]').fill("Awa Test");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Continuer" }).click();

  // 2 × 12 500 + 1 000 de frais
  await expect(page.getByTestId("total")).toHaveText(/26.000.FCFA/);
  await expect(page.getByRole("note")).toContainText("n'est pas remboursée");
  await expect(page.getByTestId("pay-instructions")).toContainText("+237 6 90 00 01 00");
  await page.locator('input[name="paymentCode"]').fill(`E2E-LIV-${Date.now()}`);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Valider ma commande" }).click();

  await page.waitForURL(/\/compte\/commandes\//);
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_a_verifier");
  await expect(page.getByTestId("thanks")).toBeVisible();
  await expect(page.getByTestId("cart-count")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("commande en retrait ; un code déjà utilisé est refusé", async ({ page }) => {
  await login(page, "690000006");
  const code = `E2E-RET-${Date.now()}`;
  for (const attempt of [1, 2]) {
    await addFirstProducts(page, 2);
    await page.goto("/panier");
    await page.getByRole("button", { name: "Commander" }).click();
    await page.getByLabel("Retrait en boutique ou point de retrait").check();
    await page.locator('select[name="pickupCity"]').selectOption("Douala");
    const v = await page.locator('select[name="pickupPoint"] option', { hasText: "Boutique Douala" }).getAttribute("value");
    await page.locator('select[name="pickupPoint"]').selectOption(v!);
    await page.locator('input[name="name"]').fill("Client Retrait");
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByTestId("total")).toHaveText(/20.500.FCFA/); // 12 500 + 8 000, sans frais
    await page.getByLabel("MTN Mobile Money").check();
    await page.locator('input[name="paymentCode"]').fill(code);
    await page.getByRole("button", { name: "Valider ma commande" }).click();
    if (attempt === 1) {
      await page.waitForURL(/\/compte\/commandes\//);
      await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_a_verifier");
    } else {
      await expect(page.getByText("déjà été utilisé")).toBeVisible();
    }
  }
});
