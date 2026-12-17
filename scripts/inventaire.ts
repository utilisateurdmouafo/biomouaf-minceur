/** (relancé le 17/12 20:30 : vérification après remise à zéro des commandes)
 * Inventaire LECTURE SEULE de la base en ligne : ce qui vient des exemples de construction et ce qui a été ajouté à la main.
 * N'écrit rien. N'affiche ni téléphone ni e-mail complet (prénoms et e-mails masqués seulement).
 * Variables : SUPABASE_URL et SUPABASE_SECRET_KEY.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const first = (s?: string | null) => (s ?? "").trim().split(/\s+/)[0] || "(sans nom)";
const mask = (e?: string | null) => (e ? e.replace(/^(.{3}).*@/, "$1…@") : "");
const slugs = (f: string) => new Set(readFileSync(f, "utf8").split("\n").slice(1).map((l) => l.split(",")[0].replace(/"/g, "").trim()).filter(Boolean));
const fromCsv = slugs("data/catalogue/produits.csv");
const fromEx = slugs("data/catalogue/exemples.csv");

async function all(table: string, select = "*") {
  const { data, error } = await db.from(table).select(select).limit(5000);
  if (error) throw new Error(`${table}: ${error.message}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return data as unknown as Record<string, any>[];
}

async function main() {
const products = await all("products", "id,slug,name_fr,active,created_at");
const items = await all("order_items", "order_id,product_id,name,qty");
const orders = await all("orders", "id,number,client_id,status,total_fcfa,created_at");
const profiles = await all("profiles", "id,full_name,role,email,created_at");
const who = new Map(profiles.map((p) => [p.id, `${first(p.full_name)} (${p.role})`]));
const pname = new Map(products.map((p) => [p.id, p.slug]));

console.log(`\n=== PRODUITS (${products.length})`);
for (const p of products.sort((a, b) => a.created_at.localeCompare(b.created_at))) {
  const src = p.slug.startsWith("exemple-") || fromEx.has(p.slug) ? "EXEMPLE" : p.slug === "produit-essai-test" ? "ESSAI" : fromCsv.has(p.slug) ? "IMPORT-FACEBOOK" : "AJOUT-MANUEL";
  const n = items.filter((i) => i.product_id === p.id).length;
  console.log(`${src.padEnd(16)} ${p.active ? "visible" : "caché  "} ${p.created_at.slice(0, 16)} ${p.slug} | ${p.name_fr} | dans ${n} commande(s)`);
}

console.log(`\n=== TÉMOIGNAGES`);
for (const t of await all("testimonials", "display_name,is_example,added_by_staff,status,created_at,product_id,client_id")) {
  console.log(`${t.is_example ? "EXEMPLE" : t.added_by_staff ? "AJOUT-ÉQUIPE" : "CLIENTE"} ${t.status} ${t.created_at.slice(0, 16)} « ${first(t.display_name)} » produit=${pname.get(t.product_id)} par ${who.get(t.client_id)}`);
}

console.log(`\n=== COMMANDES (${orders.length})`);
for (const o of orders.sort((a, b) => a.number - b.number)) {
  const its = items.filter((i) => i.order_id === o.id).map((i) => `${i.qty}× ${i.name}`).join(", ");
  console.log(`n°${o.number} ${o.created_at.slice(0, 16)} ${o.status} ${o.total_fcfa} F par ${who.get(o.client_id)} : ${its}`);
}

console.log(`\n=== COMPTES (${profiles.length})`);
for (const p of profiles.sort((a, b) => a.created_at.localeCompare(b.created_at))) console.log(`${p.created_at.slice(0, 16)} ${p.role} ${first(p.full_name)} ${mask(p.email)}`);

console.log(`\n=== ÉQUIPE INVITÉE`);
for (const s of await all("staff_invites", "email,role,created_at")) console.log(`${s.created_at.slice(0, 16)} ${s.role} ${mask(s.email)}`);

for (const t of ["appointments", "quote_requests", "quotes", "messages", "weight_entries", "assessments", "deliveries", "notifications", "closed_days", "availability", "product_images", "categories", "boutiques", "pickup_points", "delivery_zones", "stock"]) {
  const { count } = await db.from(t).select("*", { count: "exact", head: true });
  console.log(`${t}: ${count}`);
}
console.log("\n=== RDV");
for (const a of await all("appointments", "starts_at,status,client_id,created_at")) console.log(`${a.created_at.slice(0, 16)} rdv ${a.starts_at.slice(0, 16)} ${a.status} par ${who.get(a.client_id)}`);
console.log("\n=== RÉGLAGES", JSON.stringify(await all("settings")));
console.log("\n=== IMAGES PRODUITS EXTERNES (Unsplash)");
for (const i of await all("product_images", "product_id,url")) if (/unsplash|demo\//.test(i.url)) console.log(`${pname.get(i.product_id)} ${i.url.slice(0, 60)}`);
}
async function stockDetail() {
  const bout = new Map((await all("boutiques", "id,name")).map((b) => [b.id, b.name]));
  const prods = new Map((await all("products", "id,slug,active")).map((p) => [p.id, `${p.slug}${p.active ? "" : " (caché)"}`]));
  console.log("\n=== STOCK");
  for (const s of await all("stock", "product_id,boutique_id,qty")) console.log(`${prods.get(s.product_id)} @ ${bout.get(s.boutique_id)} = ${s.qty}`);
  console.log("\n=== NUMÉROS DE PAIEMENT");
  for (const b of await all("boutiques", "name,orange_money_number,mtn_money_number")) console.log(`${b.name} Orange ${b.orange_money_number} MTN ${b.mtn_money_number}`);
  console.log("\n=== ZONES");
  for (const z of await all("delivery_zones", "city,name,fee_fcfa,active,boutique_id")) console.log(`${z.city} ${z.name} ${z.fee_fcfa} F ${z.active ? "" : "(inactive)"} -> ${bout.get(z.boutique_id)}`);
  console.log("\n=== POINTS DE RETRAIT");
  for (const z of await all("pickup_points", "city,name,active,boutique_id")) console.log(`${z.city} ${z.name} ${z.active ? "" : "(inactif)"} -> ${bout.get(z.boutique_id)}`);
  console.log("\n=== COMMANDES RÉCENTES");
  for (const o of await all("orders", "number,status,created_at,boutique_id")) console.log(`n°${o.number} ${o.status} ${o.created_at.slice(0, 16)} ${bout.get(o.boutique_id)}`);
  console.log("\n=== ÉQUIPE ET BOUTIQUE");
  const staff = (await all("profiles", "id,full_name,role,boutique_id")).filter((p) => p.role !== "client");
  for (const p of staff) console.log(`${p.role} ${String(p.full_name ?? "").split(" ")[0]} -> ${bout.get(p.boutique_id) ?? "(aucune boutique)"}`);
  console.log("\n=== INVITATIONS PAR NUMÉRO");
  for (const i of await all("staff_phone_invites", "role,full_name,boutique_id,created_at")) console.log(`${i.created_at.slice(0, 16)} ${i.role} ${String(i.full_name).split(" ")[0]} -> ${bout.get(i.boutique_id)}`);
  console.log("\n=== NOTIFICATIONS DES COMMANDES (24 h)");
  const role = new Map(staff.map((p) => [p.id, `${p.role}@${bout.get(p.boutique_id) ?? "-"}`]));
  const since = new Date(Date.now() - 86400_000).toISOString();
  for (const n of await all("notifications", "user_id,kind,payload,created_at,read_at,wa_status"))
    if (n.created_at >= since && String(n.kind).startsWith("commande")) console.log(`${n.created_at.slice(0, 16)} ${n.kind} n°${n.payload?.number} -> ${role.get(n.user_id) ?? "cliente"} ${n.read_at ? "lue" : "non lue"} wa=${n.wa_status}`);
}
stockDetail().then(() => main()).catch((e) => { console.error(e); process.exit(1); });
