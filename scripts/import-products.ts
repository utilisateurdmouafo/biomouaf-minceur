/**
 * Import du catalogue : npx tsx scripts/import-products.ts produits.csv dossier-photos/
 * Variables : SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SECRET_KEY (clé secrète, jamais dans le navigateur).
 * Écrit dossier-photos/photos-a-refaire.txt (photos sous 800 px ou floues).
 */
import { createClient } from "@supabase/supabase-js";
import { importProducts } from "./import/lib";

const [csv, dir] = process.argv.slice(2);
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!csv || !dir || !url || !key) {
  console.error("Usage : SUPABASE_URL=… SUPABASE_SECRET_KEY=… npx tsx scripts/import-products.ts produits.csv photos/");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
importProducts(db, csv, dir).then(({ imported, errors, redo }) => {
  console.log(`\n${imported} produit(s) importé(s). ${redo.length} photo(s) à refaire (voir photos-a-refaire.txt).`);
  if (errors.length) { console.error("Problèmes :\n- " + errors.join("\n- ")); process.exit(2); }
});
