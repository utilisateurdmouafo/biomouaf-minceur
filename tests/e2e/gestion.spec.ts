import path from "node:path";
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

const PRODUCT = "produit-demo-1";
const photo = (n: number) => path.join(process.cwd(), `public/demo/p${n}-1.webp`);
const day = (offset: number) => new Date(Date.now() + 3600_000 + offset * 86400_000).toISOString().slice(0, 10);

test.afterEach(async () => {
  await sql`delete from testimonials where added_by_staff`;
  await sql`delete from closed_days`;
  await sql`delete from availability where dieteticien_id = '00000000-0000-0000-0000-0000000000a5'`;
});

test("gérant : ajoute un témoignage reçu d'une cliente, publié tout de suite", async ({ page, browser }) => {
  await login(page, "690000005");
  await page.goto("/pro/temoignages");
  await page.getByTestId("add-received").click();
  await expect(page).toHaveURL(/\/pro\/temoignages\/ajouter$/);
  const form = page.getByTestId("testimonial-form");
  const [{ id }] = await sql`select id from products where slug = ${PRODUCT}`;
  await form.getByTestId("testimonial-product").selectOption(id);
  await form.locator('input[name="display_name"]').fill("Aïcha M.");
  await form.locator('input[name="duration"]').fill("1 mois");
  await form.locator('textarea[name="body"]').fill("Reçu sur WhatsApp : très contente du suivi.");
  await form.getByTestId("photo-before").setInputFiles(photo(1));
  await form.getByTestId("photo-after").setInputFiles(photo(2));
  await expect(form.getByTestId("preview-after")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await form.getByTestId("consent").check();
  await form.getByTestId("send-testimonial").click();
  await expect(page).toHaveURL(/\/pro\/temoignages$/);
  await expect(page.getByTestId("moderation-valide")).toContainText("Aïcha M.");

  const visitor = await browser.newPage();
  await visitor.goto(`/produit/${PRODUCT}`);
  await expect(visitor.getByTestId("testimonials")).toContainText("Aïcha M.");
  await visitor.close();
});

test("gérant : ferme un jour (congé), il apparaît fermé dans le calendrier, puis le rouvre", async ({ page, browser }) => {
  const d = day(9);
  await login(page, "690000005");
  await page.goto("/pro/gerant/reglages");
  const form = page.getByTestId("closed-form");
  await form.getByTestId("closed-day").fill(d);
  await form.locator('input[name="reason"]').fill("Congé");
  await form.getByRole("button", { name: "Fermer ce jour" }).click();
  await expect(page.getByTestId("closed-item")).toHaveCount(1);
  await expectNoHorizontalOverflow(page);

  const visitor = await browser.newPage();
  await visitor.goto("/rendez-vous");
  const cell = visitor.locator(`[data-testid="cal-day"][data-day="${d}"]`);
  await expect(visitor.getByTestId("calendar")).toBeVisible();
  if (!(await cell.count())) await visitor.getByTestId("next-month").click();
  await expect(cell).toHaveAttribute("data-state", "closed");

  await page.getByRole("button", { name: "Rouvrir" }).click();
  await expect(page.getByTestId("closed-item")).toHaveCount(0);
  await visitor.reload();
  if (!(await cell.count())) await visitor.getByTestId("next-month").click();
  await expect(cell).not.toHaveAttribute("data-state", "closed");
  await visitor.close();
});

test("gérant : saisit ses propres plages de rendez-vous", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/dieteticien/disponibilites");
  await expect(page).toHaveURL(/disponibilites/);
  const before = await page.getByTestId("availability").count();
  await page.locator('input[name="from"]').fill("14:00");
  await page.locator('input[name="to"]').fill("16:00");
  await page.getByRole("button", { name: "Ajouter" }).click();
  await expect(page.getByTestId("availability")).toHaveCount(before + 1);
  await expectNoHorizontalOverflow(page);
});
