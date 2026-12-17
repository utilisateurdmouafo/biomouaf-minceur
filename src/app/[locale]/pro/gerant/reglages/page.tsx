import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { addClosedDay, removeClosedDay, saveSettings, saveShowcase } from "@/features/admin/actions";

export default async function SettingsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/reglages");
  const t = await getTranslations("admin");
  const format = await getFormatter();
  const supabase = await createClient();
  const [{ data: s }, { data: products }, { data: closed }] = await Promise.all([
    supabase.from("settings").select("price_bilan_fcfa, price_suivi_fcfa, slot_minutes, consult_days, consult_start, consult_end, announcement_fr, announcement_en, featured_product_id, show_example_testimonials, cashout_fee_mode, cashout_fee_percent, cashout_fee_min_fcfa, cashout_fee_fixed_fcfa").single(),
    supabase.from("products").select("id, name_fr, promo_percent").eq("active", true).order("position"),
    supabase.from("closed_days").select("day, reason").gte("day", new Date().toISOString().slice(0, 10)).order("day"),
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
        <fieldset className="space-y-2" data-testid="momo-fee-settings">
          <legend className="text-sm font-semibold">{t("momoFeeTitle")}</legend>
          <p className="text-xs text-ink/70">{t("momoFeeHint")}</p>
          <div className="grid gap-2 sm:grid-cols-4">
            <Field label={t("momoFeeMode")}>
              <select name="cashout_fee_mode" defaultValue={s?.cashout_fee_mode ?? "pourcent"} className="input">
                <option value="pourcent">{t("momoFeePercentMode")}</option>
                <option value="fixe">{t("momoFeeFixedMode")}</option>
                <option value="aucun">{t("momoFeeNone")}</option>
              </select>
            </Field>
            <Field label={t("momoFeePercent")}><input name="cashout_fee_percent" type="number" min={0} max={20} step={0.1} required inputMode="decimal" defaultValue={s?.cashout_fee_percent ?? 1.5} className="input" /></Field>
            <Field label={t("momoFeeMin")}><input name="cashout_fee_min_fcfa" type="number" min={0} step={50} required inputMode="numeric" defaultValue={s?.cashout_fee_min_fcfa ?? 50} className="input" /></Field>
            <Field label={t("momoFeeFixed")}><input name="cashout_fee_fixed_fcfa" type="number" min={0} step={50} required inputMode="numeric" defaultValue={s?.cashout_fee_fixed_fcfa ?? 0} className="input" /></Field>
          </div>
        </fieldset>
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
      <h2 className="pt-2 font-semibold text-primary">{t("closedDays")}</h2>
      <AdminForm action={addClosedDay} testId="closed-form" submit={t("addClosed")} resetOnSuccess>
        <p className="text-xs text-ink/60">{t("closedDaysHint")}</p>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("closedDays")}><input name="day" type="date" required className="input" data-testid="closed-day" /></Field>
          <Field label={t("closedReason")}><input name="reason" maxLength={80} className="input" /></Field>
        </div>
      </AdminForm>
      {(closed ?? []).length === 0 ? <p className="text-sm text-ink/60">{t("noClosed")}</p> : (
          <ul className="space-y-1.5" data-testid="closed-list">
            {(closed ?? []).map((c) => (
              <li key={c.day} className="flex items-center justify-between gap-2 rounded-xl bg-black/5 px-3 py-2 text-sm" data-testid="closed-item">
                <span className="min-w-0"><span className="font-semibold capitalize">{format.dateTime(new Date(`${c.day}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long" })}</span>{c.reason ? ` · ${c.reason}` : ""}</span>
                <form action={removeClosedDay} className="shrink-0"><button type="submit" name="remove_day" value={c.day} className="text-xs font-semibold text-red-700 underline">{t("removeClosed")}</button></form>
              </li>
            ))}
          </ul>
        )}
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
