import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareProductPhoto } from "../../src/lib/photo";

export type ProductRow = {
  slug: string; name_fr: string; name_en: string; desc_fr: string; desc_en: string;
  price_fcfa: number; position: number; active: boolean; photos: string[]; espace?: string;
};

/** Lit un CSV (séparateur ; ou , détecté sur l'en-tête), guillemets doubles à la manière d'Excel. */
export function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  const [header, ...data] = rows;
  const keys = (header ?? []).map((h) => h.trim().toLowerCase());
  return data.map((r) => Object.fromEntries(keys.map((k, j) => [k, (r[j] ?? "").trim()])));
}

export function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

/** Valide les lignes du CSV. Colonnes : nom_fr, nom_en, description_fr, description_en, prix_fcfa, photos (fichiers ou adresses https, séparés par |), ordre, visible, espace. */
export function toProductRows(rows: Record<string, string>[]): { products: ProductRow[]; errors: string[] } {
  const products: ProductRow[] = [], errors: string[] = [];
  rows.forEach((r, idx) => {
    const line = idx + 2;
    const name = r.nom_fr ?? "";
    const price = Number((r.prix_fcfa ?? "").replace(/[\s  ]/g, ""));
    if (!name) return void errors.push(`ligne ${line} : nom_fr manquant`);
    if (!Number.isInteger(price) || price < 0 || r.prix_fcfa === "") return void errors.push(`ligne ${line} : prix_fcfa invalide (${r.prix_fcfa ?? ""})`);
    products.push({
      slug: r.slug ? slugify(r.slug) : slugify(name),
      name_fr: name,
      name_en: r.nom_en || name,
      desc_fr: r.description_fr ?? "",
      desc_en: r.description_en || r.description_fr || "",
      price_fcfa: price,
      position: r.ordre ? Number(r.ordre) || 0 : idx,
      active: !["non", "no", "0", "false"].includes((r.visible ?? "oui").toLowerCase()),
      photos: (r.photos ?? "").split("|").map((p) => p.trim()).filter(Boolean),
      ...(r.espace ? { espace: slugify(r.espace.replace(/^\s*biomouaf\s+/i, "")) } : {}),
    });
  });
  return { products, errors };
}

/** Crée ou met à jour chaque produit (par slug) et remplace ses photos si le CSV en donne. */
export async function importProducts(db: SupabaseClient, csvPath: string, photosDir: string, log: (s: string) => void = console.log) {
  const { products, errors } = toProductRows(parseCsv(await readFile(csvPath, "utf8")));
  const redo: string[] = [];
  const { data: cats, error: catErr } = await db.from("categories").select("id, slug");
  if (catErr) throw new Error(`lecture des espaces impossible : ${catErr.message}`);
  const spaceId = new Map((cats ?? []).map((c) => [c.slug as string, c.id as string]));
  for (const p of products) {
    const { photos, espace, ...fields } = p;
    if (espace && !spaceId.has(espace)) { errors.push(`${p.name_fr} : espace inconnu (${espace})`); continue; }
    const row = espace ? { ...fields, category_id: spaceId.get(espace) } : fields;
    const { data, error } = await db.from("products").upsert(row, { onConflict: "slug" }).select("id").single();
    if (error || !data) { errors.push(`${p.name_fr} : ${error?.message}`); continue; }
    if (photos.length) {
      const { data: old } = await db.from("product_images").select("id, url").eq("product_id", data.id);
      const prefix = "/object/public/produits/";
      const oldPaths = (old ?? []).map((o) => o.url.split(prefix)[1]).filter(Boolean);
      if (oldPaths.length) await db.storage.from("produits").remove(oldPaths);
      await db.from("product_images").delete().eq("product_id", data.id);
      for (const [position, file] of photos.entries()) {
        let buf: Buffer;
        try {
          if (/^https:\/\//.test(file)) {
            const res = await fetch(file);
            if (!res.ok) throw new Error(String(res.status));
            buf = Buffer.from(await res.arrayBuffer());
          } else buf = await readFile(path.join(photosDir, file));
        } catch { errors.push(`${p.name_fr} : photo introuvable ${file}`); continue; }
        const { webp, problems } = await prepareProductPhoto(buf);
        if (problems.length) redo.push(`${file} (${p.name_fr}) : ${problems.join(", ")}`);
        const base = /^https:\/\//.test(file) ? "photo" : slugify(path.parse(file).name);
        const key = `${data.id}/${String(position + 1).padStart(2, "0")}-${base}.webp`;
        const up = await db.storage.from("produits").upload(key, webp, { contentType: "image/webp", upsert: true });
        if (up.error) { errors.push(`${file} : ${up.error.message}`); continue; }
        const url = db.storage.from("produits").getPublicUrl(key).data.publicUrl;
        await db.from("product_images").insert({ product_id: data.id, url, position });
      }
    }
    log(`✓ ${p.name_fr}`);
  }
  await writeFile(path.join(photosDir, "photos-a-refaire.txt"), redo.length ? redo.join("\n") + "\n" : "Aucune photo à refaire.\n");
  return { imported: products.length - errors.filter((e) => !e.startsWith("ligne")).length, errors, redo };
}
