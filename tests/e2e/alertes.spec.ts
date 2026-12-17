import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

const GERANT = "00000000-0000-0000-0000-0000000000a5";

test("alerte vivante : une nouvelle notification fait sonner et clignoter la cloche, avec une pop-up au milieu", async ({ page }) => {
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
  // pop-up au milieu de l'écran, fond assombri
  const box = (await alert.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(4);
  expect(Math.abs(box.y + box.height / 2 - vp.height / 2)).toBeLessThan(vp.height / 4);
  await expect(page.getByTestId("live-alerts-backdrop")).toBeVisible();
  await expect(page.getByTestId("bell-count")).toHaveText("1");
  await expect(page.getByTestId("bell-count")).toHaveClass(/badge-blink/);
  expect(await page.evaluate(() => (window as unknown as { __chimes: number }).__chimes)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  await expect(page.getByTestId("live-alerts-ok")).toBeFocused();
  await page.getByTestId("live-alerts-ok").click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByTestId("bell-count")).toHaveText("1"); // « OK » ferme la pop-up, la notification reste dans la cloche
  await sql`update notifications set read_at = now() where user_id = ${GERANT} and read_at is null`;
});

test("temps réel : la notification arrive en quelques secondes, sans attendre la vérification des 15 s", async ({ page }) => {
  test.setTimeout(60_000);
  await sql`update notifications set read_at = now() where user_id = ${GERANT} and read_at is null`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.liveNotifications), { timeout: 15_000 }).toBe("SUBSCRIBED");
  await sql`select public.notify(${GERANT}::uuid, 'commande_livree', jsonb_build_object('order_id', gen_random_uuid(), 'number', 5151))`;
  await expect(page.getByTestId("live-alerts")).toContainText("Commande n° 5151", { timeout: 5_000 });
  await sql`update notifications set read_at = now() where user_id = ${GERANT} and read_at is null`;
});

test("temps réel : un message de l'équipe s'affiche chez la cliente sans actualiser", async ({ page }) => {
  test.setTimeout(60_000);
  await login(page, "690000006");
  const [{ id }] = await sql`select id from profiles where phone = '+237690000006'`;
  await sql`delete from messages where client_id = ${id}`;
  await page.goto("/compte/messages");
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.liveMessages), { timeout: 15_000 }).toBe("SUBSCRIBED");
  await sql`insert into messages (client_id, sender_id, body) values (${id}, '00000000-0000-0000-0000-0000000000a5', 'Bonjour, votre commande est prête.')`;
  await expect(page.getByTestId("message")).toContainText("votre commande est prête", { timeout: 6_000 });
  await expect(page.getByTestId("live-alerts")).toContainText("Nouveau message", { timeout: 6_000 });
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("live-alerts-ok").click();
  await expect(page.getByTestId("live-alerts")).toHaveCount(0);
  await sql`delete from messages where client_id = ${id}`;
});
