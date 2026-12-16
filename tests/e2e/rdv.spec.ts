import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login, pickCalendarDay } from "./helpers";
import { sql } from "./db";

const BOUTIQUE = "00000000-0000-0000-0000-0000000000b1";

test("un créneau réservé n'apparaît plus comme libre pour un second client", async ({ page }) => {
  // jour J+5 (disponibilités 9 h → 12 h du diététicien de Yaoundé dans les données de démo)
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
  await login(page, "690000009");
  await page.goto("/rendez-vous");
  await page.getByLabel("Boutique Yaoundé (Odza)").check();
  await expect(page.getByTestId("slot").first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await pickCalendarDay(page, 5);
  const free = page.locator('[data-testid="slot"][data-taken="false"]');
  await expect(free).toHaveCount(6);
  await free.first().click();
  await page.getByRole("button", { name: "Confirmer le rendez-vous" }).click();
  await page.waitForURL(/\/compte/);
  const [a] = await sql`select starts_at, payment_status from appointments where boutique_id = ${BOUTIQUE} and status = 'confirme'`;
  expect(a.payment_status).toBe("sur_place");

  // Second client
  await page.context().clearCookies();
  await login(page, "690000008");
  await page.goto("/rendez-vous");
  await page.getByLabel("Boutique Yaoundé (Odza)").check();
  await pickCalendarDay(page, 5);
  await expect(page.locator('[data-testid="slot"][data-taken="true"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="slot"][data-taken="true"]').first()).toBeDisabled();
  await expect(page.locator('[data-testid="slot"][data-taken="false"]')).toHaveCount(5);
});

test("rendez-vous en visio : paiement Mobile Money obligatoire, puis validé par la boutique", async ({ page }) => {
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
  await login(page, "690000007");
  await page.goto("/rendez-vous");
  await page.getByLabel("Boutique Yaoundé (Odza)").check();
  await page.getByLabel("Suivi").check();
  await page.getByLabel("En visio").check();
  await pickCalendarDay(page, 3);
  await page.locator('[data-testid="slot"][data-taken="false"]').nth(1).click();
  await page.getByLabel("Google Meet").check();
  await expect(page.getByText("se paie avant l'appel")).toBeVisible();
  await page.getByLabel("Code de la transaction").fill(`RDV-E2E-${Date.now()}`);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Confirmer le rendez-vous" }).click();
  await page.waitForURL(/\/compte/);

  await page.context().clearCookies();
  await login(page, "690000003"); // boutique Yaoundé
  await page.goto("/pro/boutique/rendez-vous");
  await page.getByTestId("appointment").first().getByRole("button", { name: "Paiement reçu" }).click();
  await expect.poll(async () => (await sql`select payment_status from appointments where boutique_id = ${BOUTIQUE} and status = 'confirme'`)[0]?.payment_status).toBe("payee");

  await page.context().clearCookies();
  await login(page, "690000002"); // diététicien
  await expect(page).toHaveURL(/\/pro\/dieteticien/);
  const card = page.getByTestId("appointment").first();
  await card.getByLabel("Lien de visio (Meet) ou note").fill("https://meet.google.com/abc-defg-hij");
  await card.getByRole("button", { name: "Envoyer" }).click();
  await expect.poll(async () => (await sql`select visio_link from appointments where boutique_id = ${BOUTIQUE} and status = 'confirme'`)[0]?.visio_link).toBe("https://meet.google.com/abc-defg-hij");
  await expectNoHorizontalOverflow(page);
});

test("le diététicien ajoute une plage de disponibilité", async ({ page }) => {
  await login(page, "690000002");
  await page.goto("/pro/dieteticien/disponibilites");
  const before = await page.getByTestId("availability").count();
  await page.locator('input[name="from"]').fill("14:00");
  await page.locator('input[name="to"]').fill("16:00");
  await page.getByRole("button", { name: "Ajouter" }).click();
  await expect(page.getByTestId("availability")).toHaveCount(before + 1);
});
