import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { createOrder, sql } from "./db";

test("une nouvelle commande allume la cloche de la boutique ; ouvrir la page des notifications les marque lues", async ({ page }) => {
  const { number } = await createOrder({ mode: "retrait" });
  await login(page, "690000003");
  await page.goto("/pro/boutique");
  await expect(page.getByTestId("bell-count")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("bell").click();
  await expect(page).toHaveURL(/\/notifications/);
  const item = page.getByTestId("notification").filter({ hasText: `Nouvelle commande n° ${number} (` }); // « paiement à vérifier »
  await expect(page.getByTestId("notification").filter({ hasText: `Nouvelle commande n° ${number} : en attente` })).toHaveCount(0);
  await expect(item).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expect.poll(async () => (await sql`select count(*)::int as n from notifications n join profiles p on p.id = n.user_id
    where p.phone = '+237690000003' and n.read_at is null`)[0].n).toBe(0);
  await page.reload();
  await expect(page.getByTestId("bell-count")).toHaveCount(0);
  await item.click();
  await expect(page).toHaveURL(/\/pro\/boutique\/commandes\//);
});

test("l'envoi WhatsApp exige le secret ; sans jeton Meta il marque les notifications « ignore »", async ({ request }) => {
  const secret = readFileSync(".env.local", "utf8").match(/^CRON_SECRET=(.+)$/m)![1].trim();
  expect((await request.post("/api/notifications/whatsapp")).status()).toBe(401);
  const order = await createOrder({ mode: "retrait" });
  // l'envoi traite 50 notifications à la fois, les plus anciennes d'abord : on appelle jusqu'à atteindre celles de la commande
  await expect.poll(async () => {
    const res = await request.post("/api/notifications/whatsapp", { headers: { Authorization: `Bearer ${secret}` } });
    expect(res.status()).toBe(200);
    const [{ n }] = await sql`select count(*)::int as n from notifications where wa_status is null and payload ->> 'order_id' = ${order.id}`;
    return n;
  }, { timeout: 20_000 }).toBe(0);
});
