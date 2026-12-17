import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test("l'accueil montre les 5 espaces et un espace ne montre que ses produits", async ({ page }) => {
  const [{ id: sante }] = await sql`select id from categories where slug = 'sante'`;
  await sql`update products set category_id = ${sante} where slug = 'produit-demo-2'`;
  await page.goto("/");
  const spaces = page.getByTestId("space-card");
  await expect(spaces).toHaveCount(5);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("La solution pour le bien-être de la femme");
  await expectNoHorizontalOverflow(page);
  await spaces.filter({ hasText: "Biomouaf Santé" }).click();
  await expect(page).toHaveURL(/\/boutique\?filtre=sante/);
  await expect(page.locator('[data-testid=shop-filter][aria-current=page]')).toHaveText("Biomouaf Santé");
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await expect(page.getByTestId("product-card")).toContainText("Produit démo 2");
  await page.getByRole("link", { name: "Tous", exact: true }).click();
  await expect(page.getByTestId("product-card").filter({ hasText: "Produit démo 1" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await sql`update products set category_id = (select id from categories where slug = 'minceur') where slug = 'produit-demo-2'`;
});

test("le gérant renomme un espace et range un produit dedans", async ({ page }) => {
  await login(page, "690000005");
  await page.goto("/pro/gerant/espaces");
  await expectNoHorizontalOverflow(page);
  const form = page.getByTestId("space-form").filter({ has: page.locator('input[value="Biomouaf Fitness"]') });
  await form.locator('input[name="name_fr"]').fill("Biomouaf Fitness Pro");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByRole("status")).toContainText("Enregistré");
  const [{ name_fr }] = await sql`select name_fr from categories where slug = 'fitness'`;
  expect(name_fr).toBe("Biomouaf Fitness Pro");

  await page.goto("/pro/gerant/produits/00000000-0000-0000-0000-0000000000f3");
  const pf = page.getByTestId("product-form");
  await pf.getByLabel("Espace").selectOption({ label: "Biomouaf Fitness Pro" });
  await pf.getByRole("button", { name: "Enregistrer" }).click();
  await expect(pf.getByRole("status")).toContainText("Enregistré");
  const [{ slug }] = await sql`select c.slug from products p join categories c on c.id = p.category_id where p.id = '00000000-0000-0000-0000-0000000000f3'`;
  expect(slug).toBe("fitness");
  await sql`update categories set name_fr = 'Biomouaf Fitness' where slug = 'fitness'`;
  await sql`update products set category_id = (select id from categories where slug = 'minceur') where id = '00000000-0000-0000-0000-0000000000f3'`;
});

test("accueil : « Bonjour <prénom> et bienvenue » pour la personne connectée, message général sinon", async ({ page }) => {
  const { login } = await import("./helpers");
  const { sql } = await import("./db");
  await page.goto("/");
  await expect(page.getByTestId("hello-kicker")).toHaveText("🌿 Bonjour et bienvenue");
  const [{ old }] = await sql`select full_name as old from profiles where id = '00000000-0000-0000-0000-0000000000a5'`;
  await sql`update profiles set full_name = 'Aïcha Mbarga' where id = '00000000-0000-0000-0000-0000000000a5'`;
  try {
    await login(page, "690000005");
    await page.goto("/");
    await expect(page.getByTestId("hello-kicker")).toHaveText("🌿 Bonjour Aïcha et bienvenue");
  } finally {
    await sql`update profiles set full_name = ${old} where id = '00000000-0000-0000-0000-0000000000a5'`;
  }
});

for (const [phone, role, label] of [
  ["690000006", "client", "Cliente"],
  ["690000005", "gerant", "Gérant (admin)"],
  ["690000003", "boutique", "Vendeuse (boutique)"],
  ["690000004", "livreur", "Livreur"],
  ["690000001", "dieteticienne_principale", "Diététicienne principale"],
] as const) {
  test(`le profil connecté est affiché en haut de chaque écran : ${label}`, async ({ page }) => {
    await login(page, phone);
    for (const url of ["/", "/boutique"]) {
      await page.goto(url);
      const badge = page.getByTestId("role-badge");
      await expect(badge).toHaveAttribute("data-role", role);
      await expect(badge).toContainText(label);
      await expect(badge).toContainText("Connecté :");
    }
    await expectNoHorizontalOverflow(page);
  });
}

test("pas de bandeau de profil pour un visiteur non connecté", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("role-badge")).toHaveCount(0);
});
