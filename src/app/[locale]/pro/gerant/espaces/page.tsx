import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { saveSpace } from "@/features/admin/actions";

type S = { id: string; name_fr: string; name_en: string; desc_fr: string; desc_en: string; position: number; active: boolean };

async function SpaceFields({ s, position }: { s?: S; position: number }) {
  const t = await getTranslations("admin");
  return (
    <>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t("nameFr")}><input name="name_fr" required defaultValue={s?.name_fr} className="input" /></Field>
        <Field label={t("nameEn")}><input name="name_en" defaultValue={s?.name_en} className="input" /></Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t("descFr")}><input name="desc_fr" defaultValue={s?.desc_fr} className="input" /></Field>
        <Field label={t("descEn")}><input name="desc_en" defaultValue={s?.desc_en} className="input" /></Field>
      </div>
      <div className="flex items-end gap-3">
        <Field label={t("position")}><input name="position" type="number" min={0} inputMode="numeric" defaultValue={s?.position ?? position} className="input w-24" /></Field>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={s ? s.active : true} className="size-5 accent-[var(--color-primary)]" /> {t("visible")}
        </label>
      </div>
    </>
  );
}

export default async function SpacesAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/espaces");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, name_fr, name_en, desc_fr, desc_en, position, active").order("position");
  const spaces = (data ?? []) as S[];
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("spacesTitle")}</h1>
      <p className="text-sm text-ink/70">{t("spacesHelp")}</p>
      {spaces.map((s) => (
        <AdminForm key={s.id} action={saveSpace} testId="space-form"><SpaceFields s={s} position={s.position} /></AdminForm>
      ))}
      <details className="card p-4">
        <summary className="cursor-pointer font-semibold text-primary">{t("newSpace")}</summary>
        <AdminForm action={saveSpace} className="mt-3 space-y-3" resetOnSuccess><SpaceFields position={spaces.length + 1} /></AdminForm>
      </details>
    </div>
  );
}
