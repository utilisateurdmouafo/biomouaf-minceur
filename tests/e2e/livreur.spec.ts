import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { createOrder, SEED, sql } from "./db";


test("le livreur voit sa livraison, part puis livre ; le client voit « livrée »", async ({ page }) => {
  const order = await createOrder();
  await sql`update profiles set available = true where id = ${SEED.livreur}`;
  // la boutique valide et attribue (via la base, testé côté boutique)
  await sql.begin(async (tx) => {
    await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${JSON.stringify({ sub: "00000000-0000-0000-0000-0000000000a3", role: "authenticated" })}, true)`;
    await tx`select validate_payment(${order.id})`;
    await tx`select assign_livreur(${order.id}, ${SEED.livreur})`;
  });

  await login(page, "690000004");
  await page.goto("/pro/livreur");
  const card = page.getByTestId("delivery").filter({ hasText: `n° ${order.number} ` });
  await expect(card).toContainText("Rue E2E");
  await expect(card.getByRole("link", { name: "Appeler" })).toHaveAttribute("href", "tel:+237699999001");
  await expect(card.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/237699999001\?text=/);
  await expectNoHorizontalOverflow(page);

  await card.getByRole("button", { name: "Je suis en route" }).click();
  await expect(card).toHaveAttribute("data-status", "en_route");
  await card.getByRole("button", { name: "Livré" }).click();
  await expect(page.getByTestId("delivery").filter({ hasText: `n° ${order.number} ` })).toHaveAttribute("data-status", "livree");

  const [o] = await sql`select status from orders where id = ${order.id}`;
  expect(o.status).toBe("livree");
  const events = await sql`select status from order_events where order_id = ${order.id} order by id`;
  expect(events.map((e) => e.status)).toEqual(["attente_paiement", "paiement_a_verifier", "payee", "attribuee", "en_route", "livree"]);
});

test("le livreur se rend indisponible", async ({ page }) => {
  await sql`update profiles set available = true where id = ${SEED.livreur}`;
  await login(page, "690000004");
  await page.goto("/pro/livreur");
  await page.getByTestId("available").uncheck();
  await expect(page.getByText("Je ne suis pas disponible")).toBeVisible();
  await expect.poll(async () => (await sql`select available from profiles where id = ${SEED.livreur}`)[0].available).toBe(false);
  await sql`update profiles set available = true where id = ${SEED.livreur}`;
});
