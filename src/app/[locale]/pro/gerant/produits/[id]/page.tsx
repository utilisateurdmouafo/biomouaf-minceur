import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { PromoFields } from "@/features/admin/PromoFields";
import { DeleteProduct } from "@/features/admin/DeleteProduct";
import { PhotoManager } from "@/features/admin/PhotoManager";
import { saveProduct } from "@/features/admin/actions";

export default async function ProductEdit({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/produits");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const [{ data: p }, { data: spaces }] = await Promise.all([
    supabase.from("products").select("*, product_images(id, url, position)").eq("id", id).eq("archived", false).maybeSingle(),
    supabase.from("categories").select("id, name_fr").order("position"),
  ]);
  if (!p) notFound();
  const images = [...p.product_images].sort((a: { position: number }, b: { position: number }) => a.position - b.position);
  return (
    <div className="space-y-4">
      <Link href="/pro/gerant/produits" className="text-sm text-primary underline">← {t("productsTitle")}</Link>
      <h1 className="text-xl font-bold text-primary break-words">{p.name_fr}</h1>
      <AdminForm action={saveProduct} testId="product-form">
        <input type="hidden" name="id" value={p.id} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label={t("nameFr")}><input name="name_fr" required defaultValue={p.name_fr} className="input" /></Field>
          <Field label={t("nameEn")}><input name="name_en" defaultValue={p.name_en} className="input" /></Field>
        </div>
        <Field label={t("space")}>
          <select name="category_id" defaultValue={p.category_id ?? ""} className="input">
            <option value="">{t("noSpace")}</option>
            {(spaces ?? []).map((s) => <option key={s.id} value={s.id}>{s.name_fr}</option>)}
          </select>
        </Field>
        <Field label={t("descFr")}><textarea name="desc_fr" rows={5} defaultValue={p.desc_fr} className="input min-h-28 py-2" /></Field>
        <Field label={t("descEn")}><textarea name="desc_en" rows={5} defaultValue={p.desc_en} className="input min-h-28 py-2" /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("price")}><input name="price_fcfa" type="number" min={0} step={50} required inputMode="numeric" defaultValue={p.price_fcfa} className="input" /></Field>
          <Field label={t("position")}><input name="position" type="number" min={0} inputMode="numeric" defaultValue={p.position} className="input" /></Field>
        </div>
        <PromoFields isNew={p.is_new} isTop={p.is_top} promoPercent={p.promo_percent} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={p.active} className="size-5 accent-[var(--color-primary)]" /> {t("visible")}
        </label>
      </AdminForm>
      <PhotoManager productId={p.id} images={images.map((i: { id: string; url: string }) => ({ id: i.id, url: i.url }))} />
      <DeleteProduct productId={p.id} name={p.name_fr} />
    </div>
  );
}
