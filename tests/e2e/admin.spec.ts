import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test("le gérant crée un produit, ajoute une photo, le rend visible : il apparaît dans la boutique", async ({ page }) => {
  const name = `Thé test ${Date.now()}`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  await expectNoHorizontalOverflow(page);
  await expect(page.getByTestId("new-product")).toBeHidden(); // le formulaire est rangé dans un panneau
  await page.getByTestId("add-product").click();
  const create = page.getByTestId("new-product");
  await expect(create).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await create.locator('input[name="name_fr"]').fill(name);
  await create.locator('input[name="price_fcfa"]').fill("7500");
  await create.getByRole("button", { name: "Créer" }).click();
  await expect(page).toHaveURL(/\/pro\/gerant\/produits\/[0-9a-f-]{36}/);
  await expect(page.getByRole("heading", { name })).toBeVisible();

  const photo = await sharp({ create: { width: 1000, height: 700, channels: 3, background: "#7cb342" } })
    .composite([{ input: Buffer.from('<svg width="1000" height="700"><circle cx="500" cy="350" r="250" fill="#e65100"/><rect x="100" y="100" width="80" height="500" fill="#1b5e20"/></svg>') }])
    .jpeg().toBuffer();
  await page.locator('input[name="photos"]').setInputFiles({ name: "the.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.getByRole("button", { name: "Ajouter les photos" }).click();
  await expect(page.getByTestId("photo")).toHaveCount(1);
  const [{ url }] = await sql`select i.url from product_images i join products p on p.id = i.product_id where p.name_fr = ${name}`;
  expect(url).toMatch(/\/storage\/v1\/object\/public\/produits\/.+\.webp$/);
  const img = await (await page.request.get(url)).body();
  expect(await sharp(img).metadata()).toMatchObject({ width: 1200, height: 1200, format: "webp" });

  const form = page.getByTestId("product-form");
  await form.getByLabel("Visible dans la boutique").check();
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByRole("status")).toContainText("Enregistré");
  await expectNoHorizontalOverflow(page);

  await page.context().clearCookies();
  await page.goto("/boutique");
  await expect(page.getByText(name)).toBeVisible();
  await sql`update products set active = false where name_fr = ${name}`;
});

test("le gérant ajoute une zone de livraison avec ses quartiers, et change le prix du bilan", async ({ page }) => {
  const zone = `Zone test ${Date.now()}`;
  const [{ price_bilan_fcfa: before }] = await sql`select price_bilan_fcfa from settings`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/zones");
  await page.getByText("Ajouter une zone").click();
  const form = page.locator("details form");
  await form.locator('input[name="city"]').fill("Yaoundé");
  await form.locator('input[name="name"]').fill(zone);
  await form.locator('input[name="fee_fcfa"]').fill("2000");
  await form.locator('textarea[name="quarters"]').fill("Mvan, Nsam,  Mvan");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("zone-form").filter({ hasText: zone })).toBeVisible();
  const rows = await sql`select q.quarter from zone_quarters q join delivery_zones z on z.id = q.zone_id where z.name = ${zone} order by 1`;
  expect(rows.map((r) => r.quarter)).toEqual(["Mvan", "Nsam"]);
  await expectNoHorizontalOverflow(page);
  await sql`update delivery_zones set active = false where name = ${zone}`;

  await page.goto("/pro/gerant/reglages");
  const s = page.getByTestId("settings-form");
  await s.locator('input[name="price_bilan_fcfa"]').fill("6000");
  await s.getByRole("button", { name: "Enregistrer" }).click();
  await expect(s.getByRole("status")).toContainText("Enregistré");
  expect((await sql`select price_bilan_fcfa from settings`)[0].price_bilan_fcfa).toBe(6000);
  await sql`update settings set price_bilan_fcfa = ${before}`;
});

test("un produit exemple est signalé dans la liste du gérant", async ({ page }) => {
  await sql`insert into products (slug, name_fr, name_en, price_fcfa, active) values ('exemple-test-e2e', 'Produit exemple e2e', 'Example', 1000, false) on conflict (slug) do nothing`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  const row = page.getByTestId("admin-product").filter({ hasText: "Produit exemple e2e" });
  await expect(row.getByText("Exemple", { exact: true })).toBeVisible();
  await expect(page.getByTestId("admin-product").filter({ hasText: "Produit démo 1" }).getByText("Exemple", { exact: true })).toHaveCount(0);
  await sql`delete from products where slug = 'exemple-test-e2e'`;
});
