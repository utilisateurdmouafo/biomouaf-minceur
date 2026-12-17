import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow, login, pickCalendarDay } from "./helpers";
import { sql } from "./db";

const BOUTIQUE = "00000000-0000-0000-0000-0000000000b1";

async function presentielYaounde(page: Page) {
  await page.getByLabel("En présentiel").check();
  await expect(page.getByTestId("rdv-city")).toBeVisible();
  await page.getByTestId("rdv-city").getByLabel("Yaoundé").check();
}

test("présentiel à Yaoundé : réservé puis payé à l'avance, le créneau n'est plus libre pour un second client", async ({ page }) => {
  // jour J+5 (disponibilités 9 h → 12 h du diététicien de Yaoundé dans les données de démo)
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
  await login(page, "690000009");
  await page.goto("/rendez-vous");
  await expect(page.getByLabel(/^Consultation/)).toBeChecked();
  await presentielYaounde(page);
  await expect(page.getByTestId("slot").first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await pickCalendarDay(page, 5);
  const free = page.locator('[data-testid="slot"][data-taken="false"]');
  await expect(free).toHaveCount(6);
  await free.first().click();
  await expect(page.getByTestId("rdv-prepaid")).toContainText("moitié");
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("book-and-pay").click();
  await page.waitForURL(/\/compte\/rendez-vous\//);
  await expect(page.getByTestId("appointment-summary")).toHaveAttribute("data-payment", "attente");
  await expect(page.getByTestId("payment-panel")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  const [a] = await sql`select payment_status, payment_choice, mode from appointments where boutique_id = ${BOUTIQUE} and status = 'confirme'`;
  expect(a.payment_status).toBe("attente");
  expect(a.payment_choice).toBe("mobile_money");
  expect(a.mode).toBe("boutique");

  // paiement depuis la page du rendez-vous (code MTN)
  await page.getByTestId("payment-code").fill(`${Date.now()}`.slice(-10));
  await page.getByTestId("send-code").click();
  await expect(page.getByTestId("appointment-summary")).toHaveAttribute("data-payment", "a_verifier");

  // Second client : créneau pris
  await page.context().clearCookies();
  await login(page, "690000008");
  await page.goto("/rendez-vous");
  await presentielYaounde(page);
  await pickCalendarDay(page, 5);
  await expect(page.locator('[data-testid="slot"][data-taken="true"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="slot"][data-taken="true"]').first()).toBeDisabled();
  await expect(page.locator('[data-testid="slot"][data-taken="false"]')).toHaveCount(5);
});

test("en ligne : pas de ville, paiement obligatoire, validé par la boutique puis lien envoyé", async ({ page }) => {
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
  await login(page, "690000007");
  await page.goto("/rendez-vous");
  await page.getByLabel(/^Suivi/).check();
  await page.getByLabel("En ligne").check();
  await expect(page.getByTestId("rdv-city")).toHaveCount(0);
  await pickCalendarDay(page, 3);
  await page.locator('[data-testid="slot"][data-taken="false"]').nth(1).click();
  await page.getByLabel("Google Meet").check();
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("book-and-pay").click();
  await page.waitForURL(/\/compte\/rendez-vous\//);
  await page.getByTestId("sms").fill(`Transfert de 3100 FCFA reussi. ID transaction: PP241217.1010.B${Date.now() % 100000}. Orange Money`);
  await expect(page.getByTestId("payment-code")).toHaveValue(/^PP241217\.1010\.B/);
  await page.getByTestId("send-code").click();
  await expect.poll(async () => (await sql`select payment_status from appointments where boutique_id = ${BOUTIQUE} and status = 'confirme'`)[0]?.payment_status).toBe("a_verifier");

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

test("cliente absente : la moitié du prix est à rembourser, puis remboursée", async ({ page }) => {
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
  const diet = { id: "00000000-0000-0000-0000-0000000000d2" };
  const [client] = await sql`select id from profiles where phone = '+237690000006'`;
  const [r] = await sql`insert into appointments (dieteticien_id, boutique_id, client_id, type, mode, starts_at, status, payment_choice, payment_status, price_fcfa)
    values (${diet.id}, ${BOUTIQUE}, ${client.id}, 'bilan', 'boutique', now() - interval '1 day', 'confirme', 'mobile_money', 'payee', 5000) returning id`;

  await login(page, "690000002");
  await page.goto("/pro/dieteticien");
  const card = page.getByTestId("follow-up").getByTestId("appointment").first();
  page.once("dialog", (d) => d.accept());
  await card.getByTestId("mark-absent").click();
  await expect(card.getByTestId("refund-status")).toContainText("2 500");
  await expectNoHorizontalOverflow(page);
  await card.getByTestId("mark-refunded").click();
  await expect.poll(async () => (await sql`select refund_status from appointments where id = ${r.id}`)[0].refund_status).toBe("rembourse");
  const [a] = await sql`select attendance, refund_fcfa from appointments where id = ${r.id}`;
  expect(a.attendance).toBe("absente");
  expect(a.refund_fcfa).toBe(2500);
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
