// Captures de la vitrine (accueil, boutique, menu) à 360 et 1280 px : node scripts/captures-vitrine.mjs <dossier> [préfixe]
import { chromium } from "playwright";
const [out, prefix = ""] = process.argv.slice(2);
const base = process.env.BASE ?? "http://localhost:3000";
const pages = [["accueil", "/"], ["boutique", "/boutique"], ["boutique-promos", "/boutique?filtre=promos"]];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
for (const [w, h, tag] of [[360, 780, "360"], [1280, 800, "1280"]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  for (const [name, path] of pages) {
    await page.goto(base + path);
    await page.waitForTimeout(700);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) console.log(`DÉPASSE ${tag} ${path}: ${over}px`);
    await page.screenshot({ path: `${out}/${prefix}${name}-${tag}.png`, fullPage: true });
  }
  const menu = page.getByTestId("menu-button");
  if (await menu.count()) {
    await page.goto(base + "/");
    await menu.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${prefix}menu-${tag}.png` });
  }
  await ctx.close();
}
await browser.close();
