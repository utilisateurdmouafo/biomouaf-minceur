import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatFcfa } from "@/lib/money";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { saveProduct } from "@/features/admin/actions";

export default async function ProductsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/produits");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id, slug, name_fr, price_fcfa, active, position, product_images(url, position)").order("position").order("name_fr");
  const products = data ?? [];
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-primary">{t("productsTitle")}</h1>
      <AdminForm action={saveProduct} submit={t("create")} openAfterCreate="/pro/gerant/produits" testId="new-product">
        <h2 className="font-semibold">{t("newProduct")}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label={t("nameFr")}><input name="name_fr" required className="input" /></Field>
          <Field label={t("price")}><input name="price_fcfa" type="number" min={0} step={50} required inputMode="numeric" className="input" /></Field>
        </div>
        <input type="hidden" name="name_en" value="" /><input type="hidden" name="desc_fr" value="" /><input type="hidden" name="desc_en" value="" />
        <input type="hidden" name="position" value={products.length} /><input type="hidden" name="active" value="false" />
        <p className="text-xs text-ink/70">{t("newProductHelp")}</p>
      </AdminForm>
      {products.length === 0 ? <p className="text-sm text-ink/70">{t("noProducts")}</p> : (
        <ul className="space-y-2">
          {products.map((p) => {
            const img = [...p.product_images].sort((a, b) => a.position - b.position)[0];
            return (
              <li key={p.id}>
                <Link href={`/pro/gerant/produits/${p.id}`} className="card card-lift press flex items-center gap-3 p-2" data-testid="admin-product">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-black/5">
                    {img && <Image src={img.url} alt="" fill sizes="56px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name_fr}</p>
                    <p className="text-sm text-ink/70">{formatFcfa(p.price_fcfa)}</p>
                    {p.slug.startsWith("exemple-") && <span className="mt-0.5 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">{t("example")}</span>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${p.active ? "bg-primary/10 text-primary" : "bg-black/5 text-ink/70"}`}>
                    {p.active ? t("active") : t("hidden")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
