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
        if (style.position !== "fixed" && !el.closest("[data-scroll-x], [inert]")) offenders.push(`${el.tagName}.${(el as HTMLElement).className}`.slice(0, 80));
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
  // Première connexion sans nom : écran « Comment vous appelez-vous ? »
  if (page.url().includes("/bienvenue")) {
    await page.locator('input[name="full_name"]').fill("Cliente Test");
    await page.getByRole("button", { name: /enregistrer|save/i }).click();
    await page.waitForURL((url) => !url.pathname.includes("bienvenue"));
  }
}

/** Aucune carte n'a son texte collé au bord : marge intérieure d'au moins 8 px (sauf cartes photo marquées data-flush). */
export async function expectCardsPadded(page: Page) {
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".card:not([data-flush])")]
      .filter((el) => el.offsetParent !== null || el.closest("dialog[open]"))
      .filter((el) => { const s = getComputedStyle(el); return Math.min(parseFloat(s.paddingLeft), parseFloat(s.paddingTop)) < 8; })
      .map((el) => `${el.tagName}.${el.className}`.slice(0, 80)));
  expect(bad, "cartes sans marge intérieure").toEqual([]);
}

/** Ouvre le menu latéral (bouton « 3 barres ») et attend qu'il soit visible. */
export async function openMenu(page: Page) {
  await page.getByTestId("menu-button").click();
  await expect(page.getByTestId("site-menu")).toHaveAttribute("data-open", "true");
  return page.getByTestId("site-menu");
}

/** Connecté : le menu propose « Mon espace » (client) ou « Espace pro » (équipe) à la place de « Se connecter ». */
export async function expectSignedIn(page: Page) {
  const menu = await openMenu(page);
  await expect(menu.getByTestId("menu-account").or(menu.getByTestId("menu-pro"))).toBeVisible();
  await expect(menu.getByTestId("menu-login")).toHaveCount(0);
  await menu.getByTestId("menu-close").click();
}

/** Choisit le jour J+offset (heure de Douala) dans le calendrier du mois, en passant au mois suivant si besoin. */
export async function pickCalendarDay(page: Page, offset: number): Promise<string> {
  const d = new Date(Date.now() + 3600_000 + offset * 86400_000).toISOString().slice(0, 10);
  const cell = page.locator(`[data-testid="cal-day"][data-day="${d}"]`);
  await expect(page.getByTestId("calendar")).toBeVisible();
  if (!(await cell.count())) await page.getByTestId("next-month").click();
  await expect(cell).toBeEnabled();
  await cell.click();
  return d;
}
