"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { prepareProductPhoto } from "@/lib/photo";
import { getProfile } from "@/lib/auth";
import { brand } from "@/config/brand";

/** Toutes les actions d'administration sont réservées au gérant (vérifié avant tout travail, en plus des règles de la base). */
async function assertGerant() {
  const p = await getProfile();
  if (p?.role !== "gerant") throw new Error("réservé au gérant");
}

export type FormState = { ok: boolean; message?: string; id?: string } | null;

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const int = (min = 0) => z.coerce.number().int().min(min);
const text = (max: number) => z.string().trim().max(max);
const req = (max: number) => z.string().trim().min(1).max(max);
const optGuid = z.preprocess((v) => (v === "" || v == null ? null : v), z.guid().nullable());

function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "produit";
}

function done(error: { message: string; code?: string } | null, id?: string): FormState {
  revalidatePath("/", "layout");
  if (!error) return { ok: true, id };
  return { ok: false, message: error.code === "23505" ? "duplicate" : "error" };
}

// Produits ------------------------------------------------------------------
const productSchema = z.object({
  id: optGuid,
  name_fr: req(120), name_en: text(120), desc_fr: text(4000), desc_en: text(4000),
  price_fcfa: int(0), position: int(0), active: bool, category_id: optGuid.optional(),
  is_new: bool,
  is_top: bool,
  promo_percent: z.preprocess((v) => (v === undefined || v === "" ? 0 : v), z.coerce.number().int().min(0).max(90)),
});

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = productSchema.safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const { id, ...row } = i.data;
  const values = { ...row, name_en: row.name_en || row.name_fr, desc_en: row.desc_en || row.desc_fr };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("products").update(values).eq("id", id);
    return done(error, id);
  }
  let slug = slugify(row.name_fr);
  const { data: same } = await supabase.from("products").select("slug").like("slug", `${slug}%`);
  if (same?.some((s) => s.slug === slug)) slug = `${slug}-${(same?.length ?? 0) + 1}`;
  const { data, error } = await supabase.from("products").insert({ ...values, slug }).select("id").single();
  return done(error, data?.id);
}

export async function uploadPhotos(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const productId = z.guid().parse(form.get("product_id"));
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return { ok: false, message: "nofile" };
  const supabase = await createClient();
  const { data: last } = await supabase.from("product_images").select("position").eq("product_id", productId).order("position", { ascending: false }).limit(1);
  let position = (last?.[0]?.position ?? -1) + 1;
  const warnings: string[] = [];
  for (const file of files) {
    let prepared;
    try {
      prepared = await prepareProductPhoto(Buffer.from(await file.arrayBuffer()));
    } catch {
      return { ok: false, message: "badimage" };
    }
    if (prepared.problems.length) warnings.push(`${file.name} : ${prepared.problems.join(", ")}`);
    const path = `${productId}/${crypto.randomUUID()}.webp`;
    const { error: upErr } = await supabase.storage.from("produits").upload(path, prepared.webp, { contentType: "image/webp" });
    if (upErr) return { ok: false, message: "error" };
    const url = supabase.storage.from("produits").getPublicUrl(path).data.publicUrl;
    const { error } = await supabase.from("product_images").insert({ product_id: productId, url, position: position++ });
    if (error) return { ok: false, message: "error" };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: warnings.length ? `warn:${warnings.join(" · ")}` : undefined };
}

/** Supprime un produit et ses photos. S'il a déjà été commandé, il est archivé (caché partout, historique gardé). */
export async function deleteProduct(productId: string): Promise<{ ok: boolean; mode?: "deleted" | "archived" }> {
  await assertGerant();
  const id = z.guid().parse(productId);
  const supabase = await createClient();
  const { data: imgs } = await supabase.from("product_images").select("url").eq("product_id", id);
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error?.code === "23503") {
    // déjà commandé : on garde la ligne pour l'historique, mais on la retire partout
    const { error: e2 } = await supabase.from("products").update({ archived: true, active: false }).eq("id", id);
    revalidatePath("/", "layout");
    return e2 ? { ok: false } : { ok: true, mode: "archived" };
  }
  if (error) return { ok: false };
  const marker = "/object/public/produits/";
  const paths = (imgs ?? []).map((i) => i.url).filter((u) => u.includes(marker)).map((u) => u.split(marker)[1]);
  if (paths.length) await supabase.storage.from("produits").remove(paths);
  revalidatePath("/", "layout");
  return { ok: true, mode: "deleted" };
}

export async function deletePhoto(imageId: string) {
  await assertGerant();
  const supabase = await createClient();
  const { data } = await supabase.from("product_images").select("url").eq("id", z.guid().parse(imageId)).single();
  await supabase.from("product_images").delete().eq("id", imageId);
  const marker = "/object/public/produits/";
  if (data?.url.includes(marker)) await supabase.storage.from("produits").remove([data.url.split(marker)[1]]);
  revalidatePath("/", "layout");
}

/** Déplace une photo d'un cran (la première est la photo principale). */
export async function movePhoto(imageId: string, dir: -1 | 1) {
  await assertGerant();
  const supabase = await createClient();
  const { data: img } = await supabase.from("product_images").select("product_id").eq("id", z.guid().parse(imageId)).single();
  if (!img) return;
  const { data: list } = await supabase.from("product_images").select("id").eq("product_id", img.product_id).order("position").order("id");
  const ids = (list ?? []).map((r) => r.id);
  const at = ids.indexOf(imageId), to = at + dir;
  if (at < 0 || to < 0 || to >= ids.length) return;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  await Promise.all(ids.map((id, position) => supabase.from("product_images").update({ position }).eq("id", id)));
  revalidatePath("/", "layout");
}

// Espaces (catégories) ----------------------------------------------------------
export async function saveSpace(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = z.object({ id: optGuid, name_fr: req(80), name_en: text(80), desc_fr: text(300), desc_en: text(300), position: int(0), active: bool })
    .safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const { id, ...row } = i.data;
  const values = { ...row, name_en: row.name_en || row.name_fr, desc_en: row.desc_en || row.desc_fr };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("categories").update(values).eq("id", id)
    : await supabase.from("categories").insert({ ...values, slug: slugify(row.name_fr.replace(new RegExp(`^${brand.shortName}\\s+`, "i"), "")) });
  return done(error);
}

// Boutiques et points de retrait ---------------------------------------------
const phone = z.string().trim().max(20).transform((v) => v.replace(/\s/g, "")).refine((v) => v === "" || /^\+?\d{8,15}$/.test(v)).transform((v) => (v === "" ? null : v.startsWith("+") ? v : `+237${v}`));

export async function saveBoutique(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = z.object({ id: optGuid, name: req(120), city: req(80), address: text(300), phone: phone, orange_money_number: phone, mtn_money_number: phone })
    .safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const { id, ...row } = i.data;
  const values = { ...row, phone: row.phone ?? "" };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("boutiques").update(values).eq("id", id) : await supabase.from("boutiques").insert(values);
  return done(error);
}

export async function savePickup(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = z.object({ id: optGuid, city: req(80), name: req(120), address: text(300), boutique_id: optGuid, active: bool }).safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const { id, ...row } = i.data;
  const supabase = await createClient();
  const { error } = id ? await supabase.from("pickup_points").update(row).eq("id", id) : await supabase.from("pickup_points").insert(row);
  return done(error);
}

// Zones de livraison ----------------------------------------------------------
export async function saveZone(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = z.object({
    id: optGuid, city: req(80), name: req(120), fee_fcfa: int(0), boutique_id: z.guid(), method: z.enum(["livreur", "agence"]), active: bool, quarters: text(5000),
  }).safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const { id, quarters, ...row } = i.data;
  const supabase = await createClient();
  let zoneId = id;
  if (id) {
    const { error } = await supabase.from("delivery_zones").update(row).eq("id", id);
    if (error) return done(error);
  } else {
    const { data, error } = await supabase.from("delivery_zones").insert(row).select("id").single();
    if (error) return done(error);
    zoneId = data.id;
  }
  const list = [...new Set(quarters.split(/[,\n]/).map((q) => q.trim()).filter(Boolean))];
  await supabase.from("zone_quarters").delete().eq("zone_id", zoneId!);
  if (list.length) {
    const { error } = await supabase.from("zone_quarters").insert(list.map((quarter) => ({ zone_id: zoneId!, quarter })));
    if (error) return done(error);
  }
  return done(null);
}

// Réglages ---------------------------------------------------------------------
export async function saveShowcase(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = z.object({
    announcement_fr: text(160), announcement_en: text(160),
    featured_product_id: z.preprocess((v) => (v === "" ? null : v), z.guid().nullable()),
    show_example_testimonials: bool,
  }).safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("settings").update(i.data).eq("id", true);
  return done(error);
}

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
  const i = z.object({
    price_bilan_fcfa: int(0), price_suivi_fcfa: int(0), slot_minutes: z.coerce.number().int().min(10).max(180),
    consult_days: z.array(z.coerce.number().int().min(1).max(7)).max(7),
    consult_start: hhmm, consult_end: hhmm,
    cashout_fee_mode: z.enum(["pourcent", "fixe", "aucun"]),
    cashout_fee_percent: z.coerce.number().min(0).max(20),
    cashout_fee_min_fcfa: int(0), cashout_fee_fixed_fcfa: int(0),
  }).refine((v) => v.consult_start < v.consult_end).safeParse({ ...Object.fromEntries(form), consult_days: form.getAll("consult_days") });
  if (!i.success) return { ok: false, message: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("settings").update(i.data).eq("id", true);
  return done(error);
}

// Jours fermés (congés, jours fériés) ------------------------------------------------
export async function addClosedDay(_: FormState, form: FormData): Promise<FormState> {
  await assertGerant();
  const i = z.object({ day: z.iso.date(), reason: z.string().trim().max(80).default("") }).safeParse(Object.fromEntries(form));
  if (!i.success) return { ok: false, message: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("closed_days").upsert(i.data);
  return done(error);
}

export async function removeClosedDay(form: FormData): Promise<void> {
  await assertGerant();
  const day = z.iso.date().parse(form.get("remove_day"));
  const supabase = await createClient();
  await supabase.from("closed_days").delete().eq("day", day);
  revalidatePath("/", "layout");
}
