import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login, pickCalendarDay } from "./helpers";
import { sql } from "./db";

const BOUTIQUE = "00000000-0000-0000-0000-0000000000b1";

test.afterEach(async () => {
  await sql`update settings set show_example_testimonials = false`;
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
});

test("calendrier du mois : navigation, jours complets d'exemple et réservation de bout en bout", async ({ page }) => {
  await sql`delete from appointments where boutique_id = ${BOUTIQUE}`;
  await sql`update settings set show_example_testimonials = true`;
  // un jour complet d'exemple dans les 2 prochains mois (calcul déterministe côté base)
  const [full] = await sql`
    select m.day::text as day from generate_series(0, 1) k,
      lateral get_month_slots(${BOUTIQUE}, (date_trunc('month', now() at time zone 'Africa/Douala') + k * interval '1 month')::date) m
    where m.day > (now() at time zone 'Africa/Douala')::date and m.total > 0 and m.free = 0 order by m.day limit 1`;
  expect(full, "au moins un jour complet d'exemple").toBeTruthy();

  await login(page, "690000006");
  await page.goto("/rendez-vous");
  await page.getByLabel("En présentiel").check();
  await page.getByTestId("rdv-city").getByLabel("Yaoundé").check();
  const cal = page.getByTestId("calendar");
  await expect(cal).toBeVisible();
  await expect(page.getByTestId("month-title")).not.toBeEmpty();
  await expect(page.getByTestId("prev-month")).toBeDisabled();
  await expect(cal.locator('[data-testid="cal-day"][aria-pressed="true"]')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);

  // le jour complet est barré et non cliquable
  const fullCell = page.locator(`[data-testid="cal-day"][data-day="${full.day}"]`);
  if (!(await fullCell.count())) await page.getByTestId("next-month").click();
  await expect(fullCell).toHaveAttribute("data-state", "full");
  await expect(fullCell).toBeDisabled();

  // mois suivant puis retour
  const title = await page.getByTestId("month-title").textContent();
  if (await page.getByTestId("prev-month").isEnabled()) await page.getByTestId("prev-month").click();
  await page.getByTestId("next-month").click();
  await expect(page.getByTestId("month-title")).not.toHaveText(title ?? "");
  await page.getByTestId("prev-month").click();

  // J+20 : aucune plage saisie par la diététicienne, ce sont les horaires de la semaine qui comptent
  await page.reload();
  await page.getByLabel("En présentiel").check();
  await page.getByTestId("rdv-city").getByLabel("Yaoundé").check();
  let offset = 20;
  for (;; offset++) {
    const d = new Date(Date.now() + 3600_000 + offset * 86400_000);
    const iso = d.toISOString().slice(0, 10);
    if (d.getUTCDay() === 0) continue; // dimanche fermé
    const [m] = await sql`select free from get_month_slots(${BOUTIQUE}, date_trunc('month', ${iso}::date)::date) where day = ${iso}::date`;
    if (m && m.free > 0) break;
  }
  await pickCalendarDay(page, offset);
  const free = page.locator('[data-testid="slot"][data-taken="false"]');
  await expect(free.first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await free.first().click();
  await page.getByTestId("book-and-pay").click();
  await page.waitForURL(/\/compte\/rendez-vous\//);
  const rows = await sql`select status from appointments where boutique_id = ${BOUTIQUE}`;
  expect(rows).toHaveLength(1);
  expect(rows[0].status).toBe("confirme");
});

test("réglages : le gérant change les jours et horaires de consultation", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/reglages");
  const form = page.getByTestId("settings-form");
  await form.locator('input[name="consult_end"]').fill("13:00");
  await form.getByRole("button").last().click();
  await expect.poll(async () => (await sql`select consult_end::text from settings`)[0].consult_end).toBe("13:00:00");
  await expectNoHorizontalOverflow(page);
  await sql`update settings set consult_end = '17:00'`;
});
