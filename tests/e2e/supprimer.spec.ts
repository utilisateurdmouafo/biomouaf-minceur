import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { sql } from "./db";

test("le gérant supprime un produit jamais commandé : il disparaît pour de bon", async ({ page }) => {
  const [{ id }] = await sql`insert into products (slug, name_fr, name_en, price_fcfa, active) values (${`a-supprimer-${Date.now()}`}, 'À supprimer', 'To delete', 1000, true) returning id`;
  await login(page, "690000005");
  await page.goto(`/pro/gerant/produits/${id}`);
  const box = page.getByTestId("delete-product");
  await box.getByRole("button", { name: "Supprimer ce produit" }).click();
  await expect(box).toContainText("C'est définitif");
  await box.getByRole("button", { name: "Annuler" }).click(); // on peut changer d'avis
  await box.getByRole("button", { name: "Supprimer ce produit" }).click();
  await box.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page).toHaveURL(/\/pro\/gerant\/produits$/);
  await expect(page.getByTestId("toast")).toContainText("Produit supprimé");
  expect(await sql`select 1 from products where id = ${id}`).toHaveLength(0);
});

test("un produit déjà commandé est retiré du site et de l'admin, l'historique des commandes reste", async ({ page }) => {
  const [{ product_id: id, name }] = await sql`select oi.product_id, p.name_fr as name from order_items oi join products p on p.id = oi.product_id where not p.archived limit 1`;
  await login(page, "690000005");
  await page.goto(`/pro/gerant/produits/${id}`);
  await page.getByTestId("delete-product").getByRole("button", { name: "Supprimer ce produit" }).click();
  await page.getByTestId("delete-product").getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page.getByTestId("toast")).toContainText("retiré du site");
  await expect(page.getByTestId("admin-product").filter({ hasText: name })).toHaveCount(0);
  const [row] = await sql`select archived, active from products where id = ${id}`;
  expect(row).toEqual({ archived: true, active: false });
  expect((await sql`select 1 from order_items where product_id = ${id}`).length).toBeGreaterThan(0);
  await sql`update products set archived = false, active = true where id = ${id}`;
});
