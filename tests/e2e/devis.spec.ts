import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test("demande de devis en gros → réponse du gérant → acceptation : une commande est créée", async ({ page }) => {
  const details = `Revendeur à Bafoussam, 40 boîtes (${Date.now()})`;
  await login(page, "690000007");
  await page.goto("/devis");
  await page.getByLabel("Commande en gros").check();
  await page.locator('textarea[name="details"]').fill(details);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByRole("status")).toContainText("Demande envoyée");

  // La diététicienne principale ne voit pas les demandes en gros
  await page.context().clearCookies();
  await login(page, "690000001");
  await page.goto("/pro/devis");
  await expect(page.getByTestId("quote-request").filter({ hasText: details })).toHaveCount(0);

  await page.context().clearCookies();
  await login(page, "690000005"); // gérant
  await page.goto("/pro/devis");
  const req = page.getByTestId("quote-request").filter({ hasText: details });
  await req.locator('input[name="amount"]').fill("360000");
  await req.locator('textarea[name="content"]').fill("40 boîtes à 9 000 FCFA, livraison par agence comprise");
  await req.getByRole("button", { name: "Envoyer le devis" }).click();
  await expect(page.getByTestId("quote-request").filter({ hasText: details })).toHaveCount(0); // passé dans « Envoyés »
  await expectNoHorizontalOverflow(page);

  await page.context().clearCookies();
  await login(page, "690000007");
  await page.goto("/compte");
  const card = page.getByTestId("my-quote").filter({ hasText: "Devis reçu" }).first();
  await expect(card).toContainText("360 000 FCFA");
  await card.getByRole("button", { name: "Accepter et payer" }).first().click();
  await card.getByLabel("Code de la transaction").fill(`DEVIS-E2E-${Date.now()}`);
  await card.getByRole("button", { name: "Accepter et payer" }).click();
  await page.waitForURL(/\/compte\/commandes\//);
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paiement_a_verifier");
  await expect(page.getByText("Commande sur devis")).toBeVisible();
  const [{ n }] = await sql`select count(*)::int as n from orders o join quotes q on q.id = o.quote_id join quote_requests r on r.id = q.request_id where r.details = ${details}`;
  expect(n).toBe(1);
});
