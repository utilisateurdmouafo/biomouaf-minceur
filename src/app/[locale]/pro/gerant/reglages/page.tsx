import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { saveSettings } from "@/features/admin/actions";

export default async function SettingsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/reglages");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const { data: s } = await supabase.from("settings").select("price_bilan_fcfa, price_suivi_fcfa, slot_minutes").single();
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("settingsTitle")}</h1>
      <AdminForm action={saveSettings} testId="settings-form">
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label={t("priceBilan")}><input name="price_bilan_fcfa" type="number" min={0} step={500} required inputMode="numeric" defaultValue={s?.price_bilan_fcfa} className="input" /></Field>
          <Field label={t("priceSuivi")}><input name="price_suivi_fcfa" type="number" min={0} step={500} required inputMode="numeric" defaultValue={s?.price_suivi_fcfa} className="input" /></Field>
          <Field label={t("slotMinutes")}><input name="slot_minutes" type="number" min={10} max={180} step={5} required inputMode="numeric" defaultValue={s?.slot_minutes} className="input" /></Field>
        </div>
      </AdminForm>
    </div>
  );
}
