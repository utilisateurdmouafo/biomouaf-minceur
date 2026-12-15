import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { login } from "./helpers";

// Photos de téléphone : 4032 × 3024 très détaillées, plus de 10 Mo à elles deux.
async function phonePhoto(seed: number) {
  const w = 4032, h = 3024, raw = Buffer.alloc(w * h * 3);
  let x = seed;
  for (let i = 0; i < raw.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; raw[i] = x & 0xff; }
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
}

test("le gérant ajoute 2 grosses photos de téléphone : elles sont réduites dans le navigateur et ajoutées", async ({ page }) => {
  test.setTimeout(120_000);
  const [a, b] = await Promise.all([phonePhoto(1), phonePhoto(2)]);
  expect(a.length + b.length).toBeGreaterThan(10_000_000);
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits/00000000-0000-0000-0000-0000000000f4");
  const before = await page.getByTestId("photo").count();
  const sizes: number[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/pro/gerant/produits/")) sizes.push(r.postDataBuffer()?.length ?? 0); });
  await page.locator('input[name="photos"]').setInputFiles([
    { name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: a },
    { name: "IMG_0002.jpg", mimeType: "image/jpeg", buffer: b },
  ]);
  await page.getByRole("button", { name: "Ajouter les photos" }).click();
  await expect(page.getByTestId("photo")).toHaveCount(before + 2, { timeout: 60_000 });
  await expect(page.getByTestId("toast")).toContainText("2 photos ajoutées");
  expect(Math.max(...sizes)).toBeLessThan(4_000_000); // chaque envoi reste petit (réseau mobile, limite du serveur)
  // nettoyage : on retire les 2 photos ajoutées
  for (let i = 0; i < 2; i++) {
    await page.getByTestId("photo").last().getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByTestId("photo")).toHaveCount(before + 1 - i);
  }
});

test("le gérant crée un produit avec ses photos depuis le panneau « Nouveau produit »", async ({ page }) => {
  test.setTimeout(120_000);
  const big = await phonePhoto(3);
  const small = await sharp({ create: { width: 900, height: 900, channels: 3, background: "#c4501a" } }).jpeg().toBuffer();
  const name = `Produit avec photos ${Date.now()}`;
  await login(page, "690000005");
  await page.goto("/pro/gerant/produits");
  await page.getByTestId("add-product").click();
  const form = page.getByTestId("new-product");
  await form.locator('input[name="name_fr"]').fill(name);
  await form.locator('input[name="price_fcfa"]').fill("9000");
  await form.locator('input[name="photos"]').setInputFiles([
    { name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: big },
    { name: "IMG_2.jpg", mimeType: "image/jpeg", buffer: small },
  ]);
  await expect(form).toContainText("2 photos choisies");
  await form.getByRole("button", { name: "Créer" }).click();
  await expect(page).toHaveURL(/\/pro\/gerant\/produits\/[0-9a-f-]{36}/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByTestId("photo")).toHaveCount(2);
  await expect(page.getByTestId("toast")).toContainText("2 photos ajoutées");
});
