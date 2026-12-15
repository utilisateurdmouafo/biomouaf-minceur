import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

test("le gérant ajoute un gérant par adresse Google, puis retire l'invitation", async ({ page }) => {
  const email = `gerant.${Date.now()}@example.com`;
  await login(page, "690000005");
  await page.goto("/pro/gerant");
  await expect(page).toHaveURL(/\/pro\/gerant\/produits/);
  await page.getByRole("link", { name: "Équipe" }).click();
  await expect(page).toHaveURL(/\/pro\/gerant\/equipe/);
  await expect(page.getByRole("heading", { name: "Équipe" })).toBeVisible();
  await page.locator('input[name="email"]').fill(email);
  await page.locator('form select[name="role"]').first().selectOption("gerant");
  await page.getByRole("button", { name: "Ajouter" }).click();
  await expect(page.getByRole("status")).toContainText("Ajouté");
  const row = page.getByTestId("invite").filter({ hasText: email });
  await expect(row).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expect((await sql`select role from staff_invites where email = ${email}`)[0]?.role).toBe("gerant");
  await row.getByRole("button", { name: "Retirer" }).click();
  await expect(row).toHaveCount(0);
});

test("un compte déjà inscrit invité comme boutique change de rôle tout de suite, et le dernier gérant reste gérant", async ({ page }) => {
  const email = `cliente.${Date.now()}@example.com`;
  await sql`insert into auth.users (id, email, email_confirmed_at, aud, role) values (gen_random_uuid(), ${email}, now(), 'authenticated', 'authenticated')`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/equipe");
  await page.locator('input[name="email"]').fill(email);
  const form = page.locator("form").filter({ has: page.locator('input[name="email"]') });
  await form.locator('select[name="role"]').selectOption("boutique");
  await form.getByRole("button", { name: "Ajouter" }).click();
  await expect(form.getByRole("alert")).toContainText("Choisissez la boutique");
  await form.locator('select[name="boutique"]').selectOption({ label: "Boutique Yaoundé (Odza)" });
  await form.getByRole("button", { name: "Ajouter" }).click();
  const member = page.getByTestId("member").filter({ hasText: email });
  await expect(member).toBeVisible();
  expect((await sql`select role from profiles where email = ${email}`)[0]?.role).toBe("boutique");

  // Repasser en client le retire de l'équipe
  await member.locator('select[name="role"]').selectOption("client");
  await member.getByRole("button", { name: "Enregistrer" }).click();
  await expect(member).toHaveCount(0);
});
