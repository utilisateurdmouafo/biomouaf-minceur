import { expect, type Page } from "@playwright/test";

/** Vérifie qu'aucun élément ne dépasse de l'écran (pas de défilement horizontal). */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const offenders: string[] = [];
    document.querySelectorAll("body *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > w + 1 || r.left < -1)) {
        const style = getComputedStyle(el);
        if (style.position !== "fixed" && !el.closest("[data-scroll-x]")) offenders.push(`${el.tagName}.${(el as HTMLElement).className}`.slice(0, 80));
      }
    });
    return { scroll: document.documentElement.scrollWidth - w, offenders: offenders.slice(0, 5) };
  });
  expect(overflow.offenders, "éléments qui dépassent").toEqual([]);
  expect(overflow.scroll).toBeLessThanOrEqual(0);
}

/** Connexion avec un numéro de test local (code 123456, voir supabase/config.jsonc). */
export async function login(page: Page, phone: string) {
  await page.goto("/connexion");
  await page.locator('input[name="phone"]').fill(phone);
  // Supabase n'envoie qu'un code toutes les 5 s par numéro : on réessaie si besoin
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByRole("button", { name: /recevoir le code|get the code/i }).click();
    const outcome = await Promise.race([
      page.locator('input[name="code"]').waitFor().then(() => "code" as const),
      page.locator("p[role=alert]").waitFor().then(() => "error" as const),
    ]);
    if (outcome === "code") break;
    await page.waitForTimeout(3_000);
  }
  await page.locator('input[name="code"]').fill("123456");
  await page.getByRole("button", { name: /valider|confirm/i }).click();
  await page.waitForURL((url) => !url.pathname.includes("connexion"));
}
