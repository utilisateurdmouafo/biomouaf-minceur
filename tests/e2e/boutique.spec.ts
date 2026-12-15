import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { createOrder, SEED, sql } from "./db";


test("la boutique valide un paiement puis attribue un livreur", async ({ page }) => {
  const order = await createOrder();
  await sql`update profiles set available = true where id = ${SEED.livreur}`;
  await login(page, "690000003");
  await expect(page).toHaveURL(/\/pro\/boutique/);
  await page.getByTestId("shop-order").filter({ hasText: `n° ${order.number} ` }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_a_verifier");
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Paiement reçu : valider" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "payee");

  await page.locator('select[name="livreur"]').selectOption(SEED.livreur);
  await page.getByRole("button", { name: "Confier à un livreur" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "attribuee");
  const [d] = await sql`select livreur_id from deliveries where order_id = ${order.id}`;
  expect(d.livreur_id).toBe(SEED.livreur);
});

test("refus d'un paiement avec motif, puis retrait en boutique", async ({ page }) => {
  const refused = await createOrder();
  const pickup = await createOrder({ mode: "retrait" });
  await login(page, "690000003");

  await page.goto(`/pro/boutique/commandes/${refused.id}`);
  await page.getByRole("button", { name: "Refuser le paiement" }).click();
  await page.locator('input[name="reason"]').fill("Code introuvable");
  await page.getByRole("button", { name: "Confirmer le refus" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_refuse");

  await page.goto(`/pro/boutique/commandes/${pickup.id}`);
  await page.getByRole("button", { name: "Paiement reçu : valider" }).click();
  await page.getByRole("button", { name: "Prête à retirer" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "pret_a_retirer");
  await page.getByRole("button", { name: "Retirée par le client" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "retiree");
});

test("commande par agence : la boutique saisit l'agence et le numéro d'expédition", async ({ page }) => {
  const order = await createOrder({ zoneId: SEED.zoneBafoussamAgence });
  await login(page, "690000003");
  await page.goto(`/pro/boutique/commandes/${order.id}`);
  await page.getByRole("button", { name: "Paiement reçu : valider" }).click();
  await page.locator('input[name="agency"]').fill("Agence Test Voyages");
  await page.locator('input[name="shipment"]').fill("EXP-42");
  await page.getByRole("button", { name: "Expédiée par agence" }).click();
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "expediee");
  await expect(page.getByTestId("agency")).toContainText("EXP-42");
});

test("la boutique modifie son stock", async ({ page }) => {
  await login(page, "690000003");
  await page.goto("/pro/boutique/stock");
  const row = page.getByTestId("stock-row").filter({ hasText: "Produit démo 2" });
  await row.getByLabel("Quantité").fill("33");
  await row.getByRole("button", { name: "OK" }).click();
  await expect(row.getByText("Enregistré")).toBeVisible();
  const [s] = await sql`select qty from stock where product_id = '00000000-0000-0000-0000-0000000000f2' and boutique_id = ${SEED.boutiqueYaounde}`;
  expect(s.qty).toBe(33);
  await expectNoHorizontalOverflow(page);
});
