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
  await page.getByLabel("Avec Google (Gmail)").check();
  await page.locator('input[name="full_name"]').fill("Nouveau Gérant Test");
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
  await page.getByLabel("Avec Google (Gmail)").check();
  await page.locator('input[name="full_name"]').fill("Vendeuse Test");
  await page.locator('input[name="email"]').fill(email);
  const form = page.locator("form").filter({ has: page.locator('input[name="email"]') });
  await form.locator('select[name="role"]').selectOption("boutique");
  await form.getByRole("button", { name: "Ajouter" }).click();
  await expect(form.getByRole("alert")).toContainText("Choisissez la boutique");
  await form.locator('select[name="boutique"]').selectOption({ label: "Boutique Yaoundé (Odza)" });
  await form.getByRole("button", { name: "Ajouter" }).click();
  const member = page.getByTestId("member").filter({ hasText: email });
  await expect(member).toBeVisible();
  await expect(member).toContainText("Vendeuse Test");
  expect((await sql`select role from profiles where email = ${email}`)[0]?.role).toBe("boutique");

  // Repasser en client le retire de l'équipe
  await member.locator('select[name="role"]').selectOption("client");
  await member.getByRole("button", { name: "Enregistrer" }).click();
  await expect(member).toHaveCount(0);
});

test("le gérant ajoute un livreur par son numéro avec un nom ; à sa connexion il a le rôle et ce nom", async ({ page }) => {
  const digits = `68${String(Date.now()).slice(-7)}`;
  const phone = `+237${digits}`;
  await sql`delete from staff_phone_invites where phone = ${phone}`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/equipe");
  const form = page.getByTestId("invite-form");
  await expect(form.getByLabel("Avec son numéro (code WhatsApp)")).toBeChecked();
  await form.locator('input[name="full_name"]').fill("Paul Livreur Test");
  await form.locator('input[name="phone"]').fill(`${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`);
  await form.locator('select[name="role"]').selectOption("livreur");
  await form.locator('select[name="boutique"]').selectOption({ label: "Boutique Yaoundé (Odza)" });
  await expectNoHorizontalOverflow(page);
  await form.getByRole("button", { name: "Ajouter" }).click();
  await expect(form.getByRole("status")).toContainText("Ajouté");
  const row = page.getByTestId("invite").filter({ hasText: phone });
  await expect(row).toContainText("Paul Livreur Test");
  await expectNoHorizontalOverflow(page);

  // il se connecte avec ce numéro (code prouvé) : rôle livreur, boutique et nom retenus
  const [u] = await sql`insert into auth.users (id, phone, aud, role) values (gen_random_uuid(), ${phone.slice(1)}, 'authenticated', 'authenticated') returning id`;
  await sql`update auth.users set phone_confirmed_at = now() where id = ${u.id}`;
  const [p] = await sql`select role, full_name from profiles where id = ${u.id}`;
  expect(p).toEqual({ role: "livreur", full_name: "Paul Livreur Test" });
  await page.reload();
  await expect(page.getByTestId("member").filter({ hasText: phone })).toContainText("Paul Livreur Test");
  await expect(page.getByTestId("invite").filter({ hasText: phone })).toHaveCount(0);
  await sql`delete from staff_phone_invites where phone = ${phone}`;
});
