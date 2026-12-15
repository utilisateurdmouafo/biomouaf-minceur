import { expect, test } from "@playwright/test";

test("le plan du site et robots.txt pointent vers le domaine public", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<loc>https://biomouafsolution.com</loc>");
  expect(sitemap).toContain("https://biomouafsolution.com/boutique");
  expect(sitemap).toContain("https://biomouafsolution.com/en/boutique");
  expect(sitemap).toMatch(/https:\/\/biomouafsolution\.com\/produit\/[a-z0-9-]+/);
  expect(sitemap).not.toContain("onrender");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap: https://biomouafsolution.com/sitemap.xml");
  expect(robots).toContain("Disallow: /pro");
});

