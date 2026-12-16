import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test.afterEach(async () => {
  await sql`update settings set show_example_testimonials = false`;
});

test("espaces vides : exemples marqués, visibles par le gérant en aperçu, coupés par l'interrupteur", async ({ page }) => {
  await sql`update settings set show_example_testimonials = true`;
  await login(page, "690000005"); // gérant
  await page.goto("/compte");
  for (const kind of ["clientAppointments", "weight", "clientOrders"]) {
    await expect(page.locator(`[data-testid="examples"][data-kind="${kind}"]`)).toBeVisible();
  }
  await expect(page.getByText("Exemple – démonstration").first()).toBeVisible();
  await expect(page.getByTestId("weight-chart").first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto("/compte/messages");
  await expect(page.locator('[data-testid="examples"][data-kind="messages"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto("/pro/livreur");
  await expect(page.locator('[data-testid="examples"][data-kind="deliveries"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await sql`update settings set show_example_testimonials = false`;
  await page.goto("/compte");
  await expect(page.getByTestId("examples")).toHaveCount(0);
});
