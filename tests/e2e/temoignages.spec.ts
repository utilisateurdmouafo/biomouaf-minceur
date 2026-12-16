import path from "node:path";
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";
import { sql } from "./db";

const PRODUCT = "produit-demo-1";
const photo = (n: number) => path.join(process.cwd(), `public/demo/p${n}-1.webp`);

async function clientWhoBought() {
  const [{ id: client }] = await sql`select id from profiles where phone = '+237690000006'`;
  const [{ id: product }] = await sql`select id from products where slug = ${PRODUCT}`;
  const [{ id: pickup }] = await sql`select id from pickup_points where boutique_id = '00000000-0000-0000-0000-0000000000b1' limit 1`;
  const [{ id: order }] = await sql`insert into orders (client_id, boutique_id, mode, pickup_point_id, total_fcfa, status)
    values (${client}, '00000000-0000-0000-0000-0000000000b1', 'retrait', ${pickup}, 12500, 'retiree') returning id`;
  await sql`insert into order_items (order_id, product_id, name, unit_price_fcfa, qty) values (${order}, ${product}, 'Produit démo 1', 12500, 1)`;
  return order as string;
}

test.afterEach(async () => {
  await sql`delete from testimonials where product_id = (select id from products where slug = ${PRODUCT}) or is_example`;
  await sql`update settings set show_example_testimonials = false`;
  await sql`delete from orders where total_fcfa = 12500 and status = 'retiree' and client_id = (select id from profiles where phone = '+237690000006')`;
});

test("témoignage : la cliente qui a acheté partage avant/après, caché jusqu'à validation, puis publié avec la mention", async ({ page, browser }) => {
  await clientWhoBought();
  await login(page, "690000006");
  await page.goto(`/produit/${PRODUCT}`);
  await expect(page.getByTestId("testimonials")).toHaveCount(0); // aucun témoignage inventé : rien tant que rien n'est validé
  await expect(page.getByTestId("product-testimonials-empty")).toBeVisible(); // juste un encart « pas encore de témoignage »
  await page.getByTestId("share-testimonial").click();
  await expect(page).toHaveURL(/temoignage$/);
  await expectNoHorizontalOverflow(page);

  const form = page.getByTestId("testimonial-form");
  await form.getByLabel("Prénom ou initiales").fill("Aïcha M.");
  await form.getByLabel("Ville").fill("Douala");
  await form.getByLabel("Durée d'utilisation").fill("3 semaines");
  await form.getByLabel("Votre expérience").fill("Je me sens plus légère et j'ai retrouvé de l'énergie.");
  await form.getByTestId("photo-before").setInputFiles(photo(1));
  await form.getByTestId("photo-after").setInputFiles(photo(2));
  await form.getByLabel("Flouter le visage (haut de la photo)").check();
  await expect(form.getByTestId("preview-before")).toBeVisible();
  // sans la case de consentement, rien ne part
  await form.getByTestId("send-testimonial").click();
  await expect(page).toHaveURL(/temoignage$/);
  await form.getByTestId("consent").check();
  await form.getByTestId("send-testimonial").click();
  await expect(page).toHaveURL(new RegExp(`/produit/${PRODUCT}$`));

  const [row] = await sql`select status, privacy, consent, before_path from testimonials`;
  expect(row).toMatchObject({ status: "en_attente", privacy: "visage_floute", consent: true });
  const [obj] = await sql`select count(*)::int as n from storage.objects where bucket_id = 'temoignages' and name = ${row.before_path}`;
  expect(obj.n).toBe(1);

  // un visiteur ne voit toujours rien, et le lien direct vers la photo privée ne marche pas
  const visitor = await browser.newPage();
  await visitor.goto(`/produit/${PRODUCT}`);
  await expect(visitor.getByTestId("testimonials")).toHaveCount(0);
  const direct = await visitor.request.get(`http://127.0.0.1:54321/storage/v1/object/public/temoignages/${row.before_path}`);
  expect(direct.status()).toBeGreaterThanOrEqual(400);

  // le gérant valide
  await page.context().clearCookies();
  await login(page, "690000005");
  await page.goto("/pro/temoignages");
  await expectNoHorizontalOverflow(page);
  const item = page.getByTestId("moderation-en_attente").getByTestId("moderation-item");
  await expect(item).toContainText("Aïcha M.");
  await item.getByTestId("approve").click();
  await expect(page.getByTestId("moderation-valide").getByTestId("moderation-item")).toHaveCount(1);

  // publié : visible par tous, avec le curseur avant/après et la mention
  await visitor.goto(`/produit/${PRODUCT}`);
  const section = visitor.getByTestId("testimonials");
  await expect(section.getByTestId("testimonial")).toContainText("Aïcha M.");
  await expect(section.getByTestId("testimonial")).toContainText("Utilisé pendant 3 semaines");
  await expect(section.getByTestId("testimonials-disclaimer")).toHaveText("Résultats individuels, ils varient d'une personne à l'autre.");
  const range = section.getByTestId("before-after-range");
  await range.focus();
  await visitor.keyboard.press("ArrowLeft");
  await expect(range).toHaveValue("49");
  await expect(section.locator("img").first()).toHaveJSProperty("complete", true);
  expect(await section.locator("img").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(visitor);
  await visitor.goto("/boutique");
  await expect(visitor.getByTestId("product-card").filter({ hasText: "Produit démo 1" }).getByTestId("testimonial-count")).toHaveText("1 témoignage");
  await visitor.close();
});

test("une cliente qui n'a pas acheté le produit ne voit pas le bouton, et ne peut pas ouvrir le formulaire", async ({ page }) => {
  await login(page, "690000007");
  await page.goto(`/produit/${PRODUCT}`);
  await expect(page.getByTestId("share-testimonial")).toHaveCount(0);
  await page.goto(`/produit/${PRODUCT}/temoignage`);
  await expect(page).toHaveURL(new RegExp(`/produit/${PRODUCT}$`));
});

test("refuser puis supprimer : le témoignage et ses photos disparaissent", async ({ page }) => {
  const [{ id: client }] = await sql`select id from profiles where phone = '+237690000006'`;
  const [{ id: product }] = await sql`select id from products where slug = ${PRODUCT}`;
  await sql`insert into testimonials (product_id, client_id, display_name, duration, body, before_path, after_path, consent)
    values (${product}, ${client}, 'B. K.', '1 mois', 'Un texte de témoignage pour le test.', ${client + "/x-avant.jpg"}, ${client + "/x-apres.jpg"}, true)`;
  await login(page, "690000001"); // diététicienne principale : elle modère aussi
  await page.goto("/pro/temoignages");
  const item = page.getByTestId("moderation-item").filter({ hasText: "B. K." });
  await item.getByTestId("refuse").click();
  await expect(page.getByTestId("moderation-refuse").getByTestId("moderation-item")).toHaveCount(1);
  await page.getByTestId("moderation-refuse").getByTestId("delete-testimonial").click();
  await page.getByTestId("confirm-delete").click();
  await expect(page.getByTestId("moderation-item")).toHaveCount(0);
  const [{ n }] = await sql`select count(*)::int as n from testimonials`;
  expect(n).toBe(0);
});

test("exemples de démonstration : marqués « Exemple », masqués par l'interrupteur ; la page pro n'a plus de bouton « 10 exemples »", async ({ page, browser }) => {
  await sql`update settings set show_example_testimonials = true`;
  const [{ id: pid }] = await sql`select id from products where slug = ${PRODUCT}`;
  const [{ id: uid }] = await sql`select id from profiles limit 1`;
  await sql`insert into testimonials (product_id, client_id, is_example, consent, privacy, display_name, city, duration, body, before_path, after_path)
    values (${pid}, ${uid}, true, true, 'entiere', 'Cliente exemple 1', 'Yaoundé', '2 semaines', 'Texte d''exemple pour voir le rendu de la carte.', '/demo/temoignages/avant.svg', '/demo/temoignages/apres.svg')`;
  await login(page, "690000005");
  await page.goto("/pro/temoignages");
  await expect(page.getByRole("heading", { level: 1, name: "Témoignages" })).toBeVisible();
  await expect(page.getByText(/10 exemples/)).toHaveCount(0);
  await expect(page.getByTestId("moderation-item")).toHaveCount(0); // un exemple n'est pas à modérer
  await expectNoHorizontalOverflow(page);

  const visitor = await browser.newPage();
  await visitor.goto(`/produit/${PRODUCT}`);
  const card = visitor.getByTestId("testimonial").first();
  await expect(card.getByTestId("example-ribbon")).toHaveText(/exemple/i);
  await expect(card).not.toContainText(/kg/i);
  await visitor.goto("/boutique");
  await expect(visitor.getByTestId("testimonial-count")).toHaveCount(0); // un exemple ne compte pas

  await page.goto("/pro/gerant/reglages");
  await page.getByTestId("show-examples").uncheck();
  await page.getByTestId("showcase-form").getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("showcase-form").getByRole("status")).toContainText("Enregistré");
  await visitor.goto(`/produit/${PRODUCT}`);
  await expect(visitor.getByTestId("testimonial")).toHaveCount(0);
  await sql`delete from testimonials where is_example`;
  await sql`update settings set show_example_testimonials = true`;
  await visitor.close();
});
