import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { saveZone } from "@/features/admin/actions";

type Z = { id: string; city: string; name: string; fee_fcfa: number; boutique_id: string; method: string; active: boolean; zone_quarters: { quarter: string }[] };
type B = { id: string; name: string };

async function ZoneFields({ z, boutiques }: { z?: Z; boutiques: B[] }) {
  const t = await getTranslations("admin");
  return (
    <>
      {z && <input type="hidden" name="id" value={z.id} />}
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label={t("city")}><input name="city" required defaultValue={z?.city} className="input" /></Field>
        <Field label={t("zoneName")}><input name="name" required defaultValue={z?.name} className="input" /></Field>
        <Field label={t("fee")}><input name="fee_fcfa" type="number" min={0} step={50} required inputMode="numeric" defaultValue={z?.fee_fcfa} className="input" /></Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t("supplyingShop")}>
          <select name="boutique_id" required defaultValue={z?.boutique_id ?? boutiques[0]?.id} className="input">
            {boutiques.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
        <Field label={t("method")}>
          <select name="method" defaultValue={z?.method ?? "livreur"} className="input">
            <option value="livreur">{t("methodLivreur")}</option>
            <option value="agence">{t("methodAgence")}</option>
          </select>
        </Field>
      </div>
      <Field label={t("quarters")}>
        <textarea name="quarters" rows={3} defaultValue={z?.zone_quarters.map((q) => q.quarter).sort().join(", ")} className="input min-h-20 py-2" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={z ? z.active : true} className="size-5" /> {t("served")}
      </label>
    </>
  );
}

export default async function ZonesAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/zones");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const [{ data: zones }, { data: boutiques }] = await Promise.all([
    supabase.from("delivery_zones").select("id, city, name, fee_fcfa, boutique_id, method, active, zone_quarters(quarter)").order("city").order("fee_fcfa"),
    supabase.from("boutiques").select("id, name").order("name"),
  ]);
  const bs = boutiques ?? [];
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("zonesTitle")}</h1>
      <p className="text-sm text-ink/70">{t("zonesHelp")}</p>
      {(zones ?? []).map((z) => (
        <AdminForm key={z.id} action={saveZone} testId="zone-form"><h2 className="font-semibold">{z.city} · {z.name}</h2><ZoneFields z={z as Z} boutiques={bs} /></AdminForm>
      ))}
      <details className="card p-4">
        <summary className="cursor-pointer font-semibold text-primary">{t("newZone")}</summary>
        <AdminForm action={saveZone} className="mt-3 space-y-3" resetOnSuccess><ZoneFields boutiques={bs} /></AdminForm>
      </details>
    </div>
  );
}
