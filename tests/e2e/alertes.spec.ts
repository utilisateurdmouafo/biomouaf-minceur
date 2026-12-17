import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

const GERANT = "00000000-0000-0000-0000-0000000000a5";

test("alerte vivante : une nouvelle notification fait sonner et clignoter la cloche, avec un bandeau en haut", async ({ page }) => {
  test.setTimeout(60_000);
  await sql`update notifications set read_at = now() where user_id = ${GERANT} and read_at is null`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  await expect(page.getByTestId("bell-count")).toHaveCount(0);
  await page.evaluate(() => {
    (window as unknown as { __chimes: number }).__chimes = 0;
    const Orig = window.AudioContext;
    window.AudioContext = class extends Orig { constructor() { super(); (window as unknown as { __chimes: number }).__chimes++; } } as typeof AudioContext;
  });
  await sql`select public.notify(${GERANT}::uuid, 'commande_livree', jsonb_build_object('order_id', gen_random_uuid(), 'number', 4242))`;
  const alert = page.getByTestId("live-alerts");
  await expect(alert).toBeVisible({ timeout: 25_000 });
  await expect(alert).toContainText("Commande n° 4242 livrée par le livreur.");
  await expect(page.getByTestId("bell-count")).toHaveText("1");
  await expect(page.getByTestId("bell-count")).toHaveClass(/badge-blink/);
  expect(await page.evaluate(() => (window as unknown as { __chimes: number }).__chimes)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Fermer" }).click();
  await expect(alert).toHaveCount(0);
  await sql`update notifications set read_at = now() where user_id = ${GERANT} and read_at is null`;
});
