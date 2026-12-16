import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { saveSettings, saveShowcase } from "@/features/admin/actions";

export default async function SettingsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/reglages");
  const t = await getTranslations("admin");
  const format = await getFormatter();
  const supabase = await createClient();
  const [{ data: s }, { data: products }] = await Promise.all([
    supabase.from("settings").select("price_bilan_fcfa, price_suivi_fcfa, slot_minutes, consult_days, consult_start, consult_end, announcement_fr, announcement_en, featured_product_id, show_example_testimonials").single(),
    supabase.from("products").select("id, name_fr, promo_percent").eq("active", true).order("position"),
  ]);
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("settingsTitle")}</h1>
      <AdminForm action={saveSettings} testId="settings-form">
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label={t("priceBilan")}><input name="price_bilan_fcfa" type="number" min={0} step={500} required inputMode="numeric" defaultValue={s?.price_bilan_fcfa} className="input" /></Field>
          <Field label={t("priceSuivi")}><input name="price_suivi_fcfa" type="number" min={0} step={500} required inputMode="numeric" defaultValue={s?.price_suivi_fcfa} className="input" /></Field>
          <Field label={t("slotMinutes")}><input name="slot_minutes" type="number" min={10} max={180} step={5} required inputMode="numeric" defaultValue={s?.slot_minutes} className="input" /></Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t("consultDays")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <label key={d} className="chip cursor-pointer has-[:checked]:bg-primary has-[:checked]:text-white">
                <input type="checkbox" name="consult_days" value={d} defaultChecked={(s?.consult_days ?? [1, 2, 3, 4, 5, 6]).includes(d)} className="sr-only" data-testid={`consult-day-${d}`} />
                {format.dateTime(new Date(Date.UTC(2024, 0, d, 12)), { weekday: "short" })}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("consultStart")}><input name="consult_start" type="time" required defaultValue={(s?.consult_start ?? "09:00").slice(0, 5)} className="input" /></Field>
            <Field label={t("consultEnd")}><input name="consult_end" type="time" required defaultValue={(s?.consult_end ?? "17:00").slice(0, 5)} className="input" /></Field>
          </div>
          <p className="text-xs text-ink/60">{t("consultHint")}</p>
        </fieldset>
      </AdminForm>
      <h2 className="pt-2 font-semibold text-primary">{t("showcaseTitle")}</h2>
      <AdminForm action={saveShowcase} testId="showcase-form">
        <Field label={t("announcementFr")}><input name="announcement_fr" maxLength={160} defaultValue={s?.announcement_fr ?? ""} className="input" data-testid="announcement-fr" /></Field>
        <Field label={t("announcementEn")}><input name="announcement_en" maxLength={160} defaultValue={s?.announcement_en ?? ""} className="input" /></Field>
        <Field label={t("featured")}>
          <select name="featured_product_id" defaultValue={s?.featured_product_id ?? ""} className="input" data-testid="featured-product">
            <option value="">{t("featuredAuto")}</option>
            {(products ?? []).map((p) => <option key={p.id} value={p.id}>{p.name_fr}{p.promo_percent > 0 ? ` (-${p.promo_percent} %)` : ""}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="show_example_testimonials" defaultChecked={s?.show_example_testimonials ?? true} className="size-5 accent-[var(--color-primary)]" data-testid="show-examples" />
          {t("showExamples")}
        </label>
      </AdminForm>
    </div>
  );
}
