import { test, expect } from "@playwright/test";

test("le bouton Google envoie vers Google via Supabase, avec retour sur notre site", async ({ page }) => {
  await page.goto("/connexion?next=/rendez-vous");
  const req = page.waitForRequest((r) => r.url().includes("/auth/v1/authorize") && r.url().includes("provider=google"));
  await page.getByRole("button", { name: /Google/ }).click();
  const url = new URL((await req).url());
  const back = new URL(url.searchParams.get("redirect_to")!);
  expect(back.pathname).toBe("/api/auth/callback");
  expect(back.searchParams.get("next")).toBe("/rendez-vous");
});

test("un retour Google sans code ramène à la connexion avec un message", async ({ page }) => {
  await page.goto("/api/auth/callback?error=access_denied");
  await expect(page).toHaveURL(/\/connexion/);
  await expect(page.getByText("La connexion avec Google n'a pas abouti")).toBeVisible();
});
