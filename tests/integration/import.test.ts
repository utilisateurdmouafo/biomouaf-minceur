import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { afterAll, expect, it } from "vitest";
import { importProducts } from "../../scripts/import/lib";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sql = postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres", { max: 1 });
const slug = `import-test-${Date.now()}`;
afterAll(async () => { await sql`delete from products where slug = ${slug}`; await sql.end(); });

it("importe un produit avec ses photos, signale la photo trop petite, et met à jour au second passage", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "import-"));
  await sharp({ create: { width: 1000, height: 1000, channels: 3, background: "#ffffff" } })
    .composite([{ input: Buffer.from('<svg width="1000" height="1000"><rect x="200" y="200" width="600" height="600" fill="#2e7d32"/><rect x="300" y="300" width="400" height="80" fill="#fff"/></svg>') }])
    .jpeg().toFile(path.join(dir, "grande.jpg"));
  await sharp({ create: { width: 500, height: 500, channels: 3, background: "#ff9800" } })
    .composite([{ input: Buffer.from('<svg width="500" height="500"><rect x="100" y="100" width="300" height="300" fill="#000"/></svg>') }])
    .jpeg().toFile(path.join(dir, "petite.jpg"));
  const csv = path.join(dir, "produits.csv");
  await writeFile(csv, `slug;nom_fr;nom_en;prix_fcfa;photos;visible;espace\n${slug};Tisane test;Test tea;9 000;grande.jpg | petite.jpg;non;Santé\n`);

  const r = await importProducts(db, csv, dir, () => {});
  expect(r.errors).toEqual([]);
  const [p] = await sql`select p.id, p.name_en, p.price_fcfa, p.active, c.slug as espace from products p left join categories c on c.id = p.category_id where p.slug = ${slug}`;
  expect([p.name_en, p.price_fcfa, p.active, p.espace]).toEqual(["Test tea", 9000, false, "sante"]);
  const imgs = await sql`select url from product_images where product_id = ${p.id} order by position`;
  expect(imgs).toHaveLength(2);
  expect(await readFile(path.join(dir, "photos-a-refaire.txt"), "utf8")).toContain("petite.jpg (Tisane test) : trop_petite");

  await writeFile(csv, `slug;nom_fr;prix_fcfa;photos\n${slug};Tisane test;9 500;grande.jpg\n`);
  await importProducts(db, csv, dir, () => {});
  const [again] = await sql`select p.id, p.price_fcfa, c.slug as espace from products p left join categories c on c.id = p.category_id where p.slug = ${slug}`;
  expect([again.id, again.price_fcfa, again.espace]).toEqual([p.id, 9500, "sante"]); // sans colonne espace, l'espace reste
  expect(await sql`select 1 from product_images where product_id = ${p.id}`).toHaveLength(1);
});
