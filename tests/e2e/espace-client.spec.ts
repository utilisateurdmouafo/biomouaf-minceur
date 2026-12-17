import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

const CLIENT_PHONE = "+237690000006";
const DIET = "00000000-0000-0000-0000-0000000000d2";
const BOUTIQUE = "00000000-0000-0000-0000-0000000000b1";

test("saisir deux pesées : la courbe affiche deux points", async ({ page }) => {
  await login(page, "690000006");
  const [{ id }] = await sql`select id from profiles where phone = ${CLIENT_PHONE}`;
  await sql`delete from weight_entries where client_id = ${id}`;
  await page.goto("/compte");
  await page.locator('input[name="kg"]').fill("84,0");
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await page.locator('input[name="date"]').fill(yesterday);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByTestId("weight-chart")).toHaveAttribute("data-points", "1");
  await page.locator('input[name="kg"]').fill("83,2");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByTestId("weight-chart")).toHaveAttribute("data-points", "2");
  await expect(page.locator(".recharts-line-dot")).toHaveCount(2);
  await expect(page.getByText("Évolution : -0.8 kg")).toBeVisible();
  await page.locator('input[name="kg"]').fill("12");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText("entre 20 et 300 kg")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("le client écrit à son diététicien, qui répond et rédige un bilan", async ({ page }) => {
  await login(page, "690000006");
  const [{ id }] = await sql`select id from profiles where phone = ${CLIENT_PHONE}`;
  // le client est suivi par le diététicien de Yaoundé
  await sql`insert into appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, status, payment_choice, payment_status)
            values (${id}, ${DIET}, ${BOUTIQUE}, 'bilan', 'boutique', now() - interval '10 days' + (random() * interval '1 hour'), 'annule', 'sur_place', 'sur_place')`;
  await sql`delete from messages where client_id = ${id}`;
  await page.goto("/compte/messages");
  await page.getByLabel("Votre message…").fill("Bonjour, j'ai une question sur le thé.");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByTestId("message")).toHaveCount(1);
  await expectNoHorizontalOverflow(page);

  await page.context().clearCookies();
  await login(page, "690000002");
  await page.goto("/pro/dieteticien/clients");
  await page.getByTestId("client").filter({ hasText: "non lus" }).first().click();
  await expect(page.getByTestId("message")).toHaveCount(1);
  await page.getByLabel("Votre message…").fill("Bonjour ! Le matin, avant le petit-déjeuner.");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByTestId("message")).toHaveCount(2);
  await page.getByLabel("Notes du bilan").fill("Objectif : -5 kg en 3 mois.");
  await page.getByRole("button", { name: "Enregistrer le bilan" }).click();
  await expect(page.getByTestId("assessment").first()).toContainText("-5 kg");
  await expectNoHorizontalOverflow(page);

  await page.context().clearCookies();
  await login(page, "690000006");
  await page.goto("/compte");
  await expect(page.getByTestId("messages-link")).toContainText("1");
  await expect(page.getByText("Objectif : -5 kg en 3 mois.").first()).toBeVisible();
});
