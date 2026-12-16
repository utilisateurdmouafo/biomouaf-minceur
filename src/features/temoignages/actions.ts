"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";

const schema = z.object({
  product_id: z.guid(),
  display_name: z.string().trim().min(1).max(40),
  city: z.string().trim().max(60).default(""),
  duration: z.string().trim().min(1).max(40),
  body: z.string().trim().min(10).max(600),
  before_path: z.string().min(3).max(200),
  after_path: z.string().min(3).max(200),
  privacy: z.enum(["entiere", "visage_floute", "corps"]),
  consent: z.literal(true),
});

/** Enregistre le témoignage (toujours « en attente » ; la base vérifie l'achat, le consentement et le dossier des photos). */
export async function submitTestimonial(input: z.input<typeof schema>): Promise<{ ok: boolean }> {
  const profile = await getProfile();
  if (profile?.role !== "client") return { ok: false };
  const i = schema.safeParse(input);
  if (!i.success) return { ok: false };
  if (![i.data.before_path, i.data.after_path].every((p) => p.startsWith(`${profile.id}/`))) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("testimonials").insert({ ...i.data, client_id: profile.id });
  return { ok: !error };
}

const staffSchema = schema.extend({ consent: z.literal(true) });

/** La modération ajoute un témoignage reçu d'une cliente (WhatsApp, en boutique), avec son accord : publié tout de suite. */
export async function submitStaffTestimonial(input: z.input<typeof staffSchema>): Promise<{ ok: boolean }> {
  const profile = await assertModerator();
  const i = staffSchema.safeParse(input);
  if (!i.success) return { ok: false };
  if (![i.data.before_path, i.data.after_path].every((p) => p.startsWith(`${profile.id}/`))) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("testimonials").insert({
    ...i.data, client_id: profile.id, added_by_staff: true, status: "valide", reviewed_by: profile.id, reviewed_at: new Date().toISOString(),
  });
  revalidatePath("/", "layout");
  return { ok: !error };
}

async function assertModerator() {
  const p = await getProfile();
  if (p?.role !== "gerant" && p?.role !== "dieteticienne_principale") throw new Error("réservé à la modération");
  return p;
}

export async function moderateTestimonial(id: string, status: "valide" | "refuse"): Promise<{ ok: boolean }> {
  const p = await assertModerator();
  const supabase = await createClient();
  const { error } = await supabase.from("testimonials")
    .update({ status, reviewed_by: p.id, reviewed_at: new Date().toISOString() }).eq("id", z.guid().parse(id));
  revalidatePath("/", "layout");
  return { ok: !error };
}

/** Supprime le témoignage et ses deux photos. */
export async function deleteTestimonial(id: string): Promise<{ ok: boolean }> {
  await assertModerator();
  const supabase = await createClient();
  const { data: row } = await supabase.from("testimonials").select("before_path, after_path").eq("id", z.guid().parse(id)).maybeSingle();
  const { error } = await supabase.from("testimonials").delete().eq("id", id);
  if (!error && row) await supabase.storage.from("temoignages").remove([row.before_path, row.after_path]);
  revalidatePath("/", "layout");
  return { ok: !error };
}

const EXAMPLES = [
  ["Cliente exemple 1", "Yaoundé", "2 semaines"], ["Cliente exemple 2", "Douala", "1 mois"], ["Cliente exemple 3", "Bafoussam", "3 semaines"],
  ["Cliente exemple 4", "Yaoundé", "6 semaines"], ["Cliente exemple 5", "Garoua", "1 mois"], ["Cliente exemple 6", "Douala", "2 mois"],
  ["Cliente exemple 7", "Kribi", "3 semaines"], ["Cliente exemple 8", "Bamenda", "1 mois"], ["Cliente exemple 9", "Yaoundé", "2 semaines"],
  ["Cliente exemple 10", "Limbé", "5 semaines"],
] as const;

/** Crée 10 témoignages d'EXEMPLE (un par produit Minceur ou thé), pour voir le rendu. Aucune photo de personne,
 * aucun chiffre de poids : texte et illustrations marqués « exemple ». */
export async function createExampleTestimonials(): Promise<{ ok: boolean; n?: number }> {
  const p = await assertModerator();
  const supabase = await createClient();
  const { data: products } = await supabase.from("products").select("id").eq("active", true).order("position");
  const allowed: string[] = [];
  for (const prod of products ?? []) {
    if (allowed.length >= EXAMPLES.length) break;
    const { data } = await supabase.rpc("testimonials_allowed", { p_product: prod.id });
    if (data) allowed.push(prod.id);
  }
  const rows = allowed.map((product_id, i) => ({
    product_id, client_id: p.id, is_example: true, consent: true, privacy: "entiere",
    display_name: EXAMPLES[i][0], city: EXAMPLES[i][1], duration: EXAMPLES[i][2],
    body: "Texte d'exemple : ici, la cliente raconte avec ses mots comment elle a utilisé le produit et ce qu'elle a ressenti au quotidien.",
    before_path: "/demo/temoignages/avant.svg", after_path: "/demo/temoignages/apres.svg",
  }));
  if (rows.length === 0) return { ok: false };
  const { error } = await supabase.from("testimonials").insert(rows);
  revalidatePath("/", "layout");
  return { ok: !error, n: rows.length };
}

/** Retire tous les exemples d'un coup. */
export async function deleteExampleTestimonials(): Promise<{ ok: boolean }> {
  await assertModerator();
  const supabase = await createClient();
  const { error } = await supabase.from("testimonials").delete().eq("is_example", true);
  revalidatePath("/", "layout");
  return { ok: !error };
}
