import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

const B1 = "00000000-0000-0000-0000-0000000000b1";
let order = "";
let client = "";

test.beforeEach(async () => {
  client = "00000000-0000-0000-0000-0000000000a5"; // le gérant passe une commande comme une cliente
  const [p1, p2] = await sql`select id, name_fr as name from products where active order by slug limit 2`;
  const [{ id: pickup }] = await sql`select id from pickup_points where boutique_id = ${B1} limit 1`;
  [{ id: order }] = await sql`insert into orders (client_id, boutique_id, mode, pickup_point_id, total_fcfa, status)
    values (${client}, ${B1}, 'retrait', ${pickup}, 4321, 'payee') returning id`;
  await sql`insert into order_items (order_id, product_id, name, unit_price_fcfa, qty) values
    (${order}, ${p1.id}, ${p1.name}, 1000, 1), (${order}, ${p2.id}, ${p2.name}, 3321, 1)`;
  await sql`delete from notifications where user_id = ${client} and kind = 'article_indisponible'`;
});

test.afterEach(async () => {
  await sql`delete from notifications where user_id = ${client} and kind = 'article_indisponible'`;
  await sql`delete from orders where id = ${order}`;
});

test("boutique : « J'ai / Je n'ai pas » par article, gardé au rechargement, la cliente est prévenue", async ({ page }) => {
  await login(page, "690000003");
  await page.goto(`/pro/boutique/commandes/${order}`);
  const check = page.getByTestId("items-check");
  await expect(check).toBeVisible();
  const items = check.getByTestId("check-item");
  await expect(items).toHaveCount(2);
  await items.nth(0).getByRole("button", { name: /J'ai/ }).click();
  await items.nth(1).getByRole("button", { name: /Je n'ai pas/ }).click();
  await expect(check).toContainText("1 article manque");
  await expectNoHorizontalOverflow(page);
  await expect.poll(async () => (await sql`select count(*)::int as n from order_items where order_id = ${order} and available is not null`)[0].n).toBe(2);
  await page.reload();
  await expect(page.getByTestId("items-check")).toContainText("1 article manque");
  await expect(page.getByTestId("item-unavailable")).toHaveCount(1);
  const [{ n }] = await sql`select count(*)::int as n from notifications where user_id = ${client} and kind = 'article_indisponible'`;
  expect(n).toBe(1);
  // la boutique se ravise : tout est là
  await page.getByTestId("check-item").nth(1).getByRole("button", { name: /J'ai/ }).click();
  await expect(page.getByTestId("all-there")).toBeVisible();
});
