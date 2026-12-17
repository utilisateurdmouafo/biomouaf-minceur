import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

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
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("confirm-order").click();

  // la commande est enregistrée AVANT le paiement : rien n'est perdu si la cliente quitte la page
  await page.waitForURL(/\/compte\/commandes\//);
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "attente_paiement");
  await expect(page.getByTestId("cart-count")).toHaveCount(0);
  const panel = page.getByTestId("payment-panel");
  await expect(panel.getByTestId("pay-amount")).toHaveText(/26.000.FCFA/);
  await expect(panel.getByTestId("pay-number")).toContainText("6 90 00 01 00");
  await expect(panel.getByTestId("open-operator")).toHaveAttribute("href", "tel:%23150%23");
  await expectNoHorizontalOverflow(page);
  await page.reload(); // elle revient plus tard : la commande l'attend
  await expect(page.getByTestId("payment-panel")).toBeVisible();

  // elle colle tout le SMS : le code est trouvé tout seul
  const ref = String(Date.now()).slice(-5);
  await page.getByTestId("sms").fill(`Transfert de 26000 FCFA vers 690000100 reussi. ID transaction: PP241217.0930.A${ref}. Orange Money`);
  await expect(page.getByTestId("payment-code")).toHaveValue(`PP241217.0930.A${ref}`);
  await expect(page.getByTestId("code-ok")).toBeVisible();
  await page.getByTestId("send-code").click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_a_verifier");
  await expect(page.getByTestId("thanks")).toBeVisible();
  await expect(page.getByTestId("payment-panel")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("commande en retrait ; un code déjà utilisé est refusé", async ({ page }) => {
  await login(page, "690000006");
  const code = String(Date.now()).slice(-11); // identifiant MTN : des chiffres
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
    await page.getByTestId("confirm-order").click();
    await page.waitForURL(/\/compte\/commandes\//);
    await page.getByLabel("MTN Mobile Money").check();
    await expect(page.getByTestId("open-operator")).toHaveAttribute("href", "tel:*126%23");
    await page.getByTestId("payment-code").fill("12");
    await page.getByTestId("payment-code").fill(code);
    await page.getByTestId("send-code").click();
    if (attempt === 1) {
      await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_a_verifier");
    } else {
      await expect(page.getByText("déjà été utilisé")).toBeVisible();
      await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "attente_paiement");
    }
  }
});

test("un code qui n'a pas la bonne forme est signalé tout de suite", async ({ page }) => {
  await login(page, "690000006");
  await addFirstProducts(page, 1);
  await page.goto("/panier");
  await page.getByRole("button", { name: "Commander" }).click();
  await page.getByLabel("Retrait en boutique ou point de retrait").check();
  await page.locator('select[name="pickupCity"]').selectOption("Yaoundé");
  const v = await page.locator('select[name="pickupPoint"] option').nth(1).getAttribute("value");
  await page.locator('select[name="pickupPoint"]').selectOption(v!);
  await page.locator('input[name="name"]').fill("Client Forme");
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByTestId("confirm-order").click();
  await page.waitForURL(/\/compte\/commandes\//);
  await page.getByTestId("payment-code").fill("PP2412");
  await expect(page.getByTestId("code-warning")).toContainText("ne ressemble pas");
  await expectNoHorizontalOverflow(page);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Annuler la commande" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "annulee");
});

test("stock seulement dans l'autre boutique : le panier le dit avant de commander", async ({ page }) => {
  const P = "00000000-0000-0000-0000-0000000000f1";
  const ODZA = "00000000-0000-0000-0000-0000000000b1";
  const [{ qty: before }] = await sql`select qty from stock where product_id = ${P} and boutique_id = ${ODZA}`;
  await sql`update stock set qty = 0 where product_id = ${P} and boutique_id = ${ODZA}`;
  try {
    await login(page, "690000006");
    await page.goto("/produit/produit-demo-1");
    await page.getByRole("button", { name: "Ajouter au panier" }).first().click();
    await page.goto("/panier");
    await page.getByRole("button", { name: "Commander" }).click();
    await page.getByLabel("Retrait en boutique ou point de retrait").check();
    await page.locator('select[name="pickupCity"]').selectOption("Yaoundé");
    const v = await page.locator('select[name="pickupPoint"] option').nth(1).getAttribute("value");
    await page.locator('select[name="pickupPoint"]').selectOption(v!);
    await page.locator('input[name="name"]').fill("Client Stock");
    const warn = page.getByTestId("stock-short");
    await expect(warn).toContainText("Pas assez de stock à Boutique Yaoundé (Odza)");
    await expect(warn).toContainText("plus en stock ici");
    await expect(warn).toContainText("Disponible à Boutique Douala");
    await expect(page.getByRole("button", { name: "Continuer" })).toBeDisabled();
    await expectNoHorizontalOverflow(page);
    // à Douala, c'est bon
    await page.locator('select[name="pickupCity"]').selectOption("Douala");
    const d = await page.locator('select[name="pickupPoint"] option').nth(1).getAttribute("value");
    await page.locator('select[name="pickupPoint"]').selectOption(d!);
    await expect(warn).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Continuer" })).toBeEnabled();
  } finally {
    await sql`update stock set qty = ${before} where product_id = ${P} and boutique_id = ${ODZA}`;
  }
});

test("frais de retrait Mobile Money : ligne à part, ajoutés au montant à payer", async ({ page }) => {
  await sql`update settings set cashout_fee_mode = 'pourcent', cashout_fee_percent = 1.5, cashout_fee_min_fcfa = 50`;
  try {
    await login(page, "690000006");
    await page.goto("/produit/produit-demo-1");
    await page.getByRole("button", { name: "Ajouter au panier" }).first().click();
    await page.goto("/panier");
    await page.getByRole("button", { name: "Commander" }).click();
    await page.getByLabel("Retrait en boutique ou point de retrait").check();
    await page.locator('select[name="pickupCity"]').selectOption("Douala");
    const d = await page.locator('select[name="pickupPoint"] option').nth(1).getAttribute("value");
    await page.locator('select[name="pickupPoint"]').selectOption(d!);
    await page.locator('input[name="name"]').fill("Client Frais");
    // 12 500 → 1,5 % = 187,5, arrondi à 200
    await expect(page.getByTestId("momo-fee-line")).toContainText("Frais de retrait Mobile Money");
    await expect(page.getByTestId("momo-fee")).toHaveText(/200.FCFA/);
    await expect(page.getByTestId("total")).toHaveText(/12.700.FCFA/);
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByTestId("confirm-order").click();
    await page.waitForURL(/\/compte\/commandes\//);
    await expect(page.getByTestId("pay-amount")).toHaveText(/12.700.FCFA/);
    await expect(page.getByText("Frais de retrait Mobile Money")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  } finally {
    await sql`update settings set cashout_fee_mode = 'aucun'`;
  }
});
