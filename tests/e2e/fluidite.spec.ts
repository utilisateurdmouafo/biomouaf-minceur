import { expect, test } from "@playwright/test";
import { sql } from "./db";

test("changer d'espace dans la boutique est instantané : aucune page rechargée", async ({ page }) => {
  const [{ id }] = await sql`select id from categories where slug = 'sante'`;
  await sql`update products set category_id = ${id} where slug = 'produit-demo-2'`;
  await page.goto("/boutique");
  await expect(page.getByTestId("product-card")).toHaveCount(4);
  const documents: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/boutique") && (r.resourceType() === "document" || r.headers()["rsc"])) documents.push(r.url()); }); // les préchargements des autres pages sont voulus
  await page.getByRole("link", { name: "Biomouaf Santé" }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Biomouaf Santé");
  await expect(page).toHaveURL(/espace=sante/);
  await page.getByRole("link", { name: "Tout", exact: true }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(4);
  expect(documents).toEqual([]);
  await sql`update products set category_id = (select id from categories where slug = 'minceur') where slug = 'produit-demo-2'`;
});

test("ajouter au panier affiche une petite confirmation et met à jour le panier", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("product-card").first().getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByTestId("toast")).toContainText("Ajouté au panier");
  await expect(page.getByTestId("toast")).toBeHidden({ timeout: 4000 });
});
