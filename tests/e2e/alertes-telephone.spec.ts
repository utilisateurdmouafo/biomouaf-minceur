import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { createOrder, sql, SEED } from "./db";

test("espace pro : le livreur voit « Alertes sur ce téléphone » ; le service des alertes est servi", async ({ page, context, request }) => {
  await context.grantPermissions(["notifications"]);
  await login(page, "690000004");
  await page.goto("/pro/livreur");
  const box = page.getByTestId("push-toggle");
  await expect(box).toBeVisible();
  await expect(box).toHaveAttribute("data-state", /off|on/);
  await expect(box).toContainText("livraison confiée");
  await expectNoHorizontalOverflow(page);

  const sw = await request.get("/api/push/sw");
  expect(sw.status()).toBe(200);
  expect(sw.headers()["service-worker-allowed"]).toBe("/");
  expect(await sw.text()).toContain("showNotification");
});

test("pas d'alertes téléphone proposées à une cliente", async ({ page }) => {
  await login(page, "690000006");
  await page.goto("/compte");
  await expect(page.getByTestId("push-toggle")).toHaveCount(0);
});

test("livraison confiée : l'alerte téléphone part aussitôt (et seulement pour ces alertes)", async ({ page }) => {
  const order = await createOrder();
  await sql`update profiles set available = true where id = ${SEED.livreur}`;
  await sql.begin(async (tx) => {
    await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${JSON.stringify({ sub: "00000000-0000-0000-0000-0000000000a3", role: "authenticated" })}, true)`;
    await tx`select validate_payment(${order.id})`;
  });
  await login(page, "690000003");
  await page.goto(`/pro/boutique/commandes/${order.id}`);
  await page.locator(`select[name="livreur"]`).selectOption(SEED.livreur);
  await page.getByRole("button", { name: /attribuer|confier/i }).click();
  await expect.poll(async () => (await sql`select push_status from notifications where kind = 'livraison_attribuee' and payload ->> 'order_id' = ${order.id}`)[0]?.push_status, { timeout: 15_000 })
    .toMatch(/envoye|sans_telephone/);
  // les autres alertes de suivi ne partent pas sur le téléphone
  const [{ n }] = await sql`select count(*)::int as n from notifications where kind = 'commande_statut' and payload ->> 'order_id' = ${order.id} and push_status is not null`;
  expect(n).toBe(0);
  // les clés d'envoi ont été créées par le serveur
  const [{ k }] = await sql`select count(*)::int as k from app_keys where name in ('vapid_public', 'vapid_private')`;
  expect(k).toBe(2);
});
