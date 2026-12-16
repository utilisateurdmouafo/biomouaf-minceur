import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, openMenu } from "./helpers";
import { sql } from "./db";

const PRODUCT = "produit-demo-1";

test.afterEach(async () => {
  await sql`delete from testimonials where display_name = 'Résultat T.'`;
});

test("page « Leurs résultats » : vide d'abord, puis un témoignage validé visible avec lien vers le produit", async ({ page }) => {
  await page.goto("/temoignages");
  await expect(page.getByTestId("testimonials-page")).toBeVisible();
  const before = await page.getByTestId("testimonial").count();
  const [{ id: client }] = await sql`select id from profiles where phone = '+237690000006'`;
  const [{ id: product }] = await sql`select id from products where slug = ${PRODUCT}`;
  await sql`insert into testimonials (product_id, client_id, display_name, city, duration, body, before_path, after_path, consent, status)
    values (${product}, ${client}, 'Résultat T.', 'Yaoundé', '1 mois', 'Très contente du suivi, je recommande.', ${client + "/r-avant.jpg"}, ${client + "/r-apres.jpg"}, true, 'valide')`;
  await page.reload();
  const card = page.getByTestId("testimonial").filter({ hasText: "Résultat T." });
  await expect(card).toBeVisible();
  await expect(page.getByTestId("testimonial")).toHaveCount(before + 1);
  await expect(page.getByTestId("testimonials-disclaimer")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // l'accueil montre les derniers témoignages avec un lien vers la page
  await page.goto("/");
  await expect(page.getByTestId("home-testimonials").getByText("Résultat T.")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("home-testimonials-all").click();
  await expect(page).toHaveURL(/\/temoignages$/);

  await card.getByTestId("testimonial-product-link").click();
  await expect(page).toHaveURL(new RegExp(`/produit/${PRODUCT}$`));
});

test("le menu mène à « Résultats »", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile-360", "menu mobile");
  await page.goto("/boutique");
  await openMenu(page);
  await page.getByTestId("menu-results").click();
  await expect(page).toHaveURL(/\/temoignages$/);
});

test("en-tête ordinateur : chaque onglet tient sur une seule ligne", async ({ page }, info) => {
  test.skip(!info.project.name.includes("desktop"), "onglets visibles seulement sur ordinateur");
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const tabs = page.getByRole("navigation", { name: /./ }).first().getByRole("link");
    const n = await tabs.count();
    expect(n).toBeGreaterThan(3);
    for (let i = 0; i < n; i++) {
      const box = await tabs.nth(i).boundingBox();
      expect(box!.height, `onglet ${i} à ${width}px`).toBeLessThanOrEqual(40);
      expect(await tabs.nth(i).evaluate((a) => getComputedStyle(a).whiteSpace), "le texte d'un onglet ne se coupe jamais").toBe("nowrap");
    }
    await expectNoHorizontalOverflow(page);
    const row = page.getByTestId("site-header").locator("> div").first();
    expect(await row.evaluate((d) => d.scrollWidth <= d.clientWidth), `en-tête sans débordement à ${width}px`).toBe(true);
  }
});
