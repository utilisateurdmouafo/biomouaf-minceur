import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminForm, Field } from "@/features/admin/AdminForm";
import { saveBoutique, savePickup } from "@/features/admin/actions";

type B = { id: string; name: string; city: string; address: string; phone: string; orange_money_number: string | null; mtn_money_number: string | null };
type P = { id: string; city: string; name: string; address: string; boutique_id: string | null; active: boolean };

async function BoutiqueFields({ b }: { b?: B }) {
  const t = await getTranslations("admin");
  return (
    <>
      {b && <input type="hidden" name="id" value={b.id} />}
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t("name")}><input name="name" required defaultValue={b?.name} className="input" /></Field>
        <Field label={t("city")}><input name="city" required defaultValue={b?.city} className="input" /></Field>
      </div>
      <Field label={t("address")}><input name="address" defaultValue={b?.address} className="input" /></Field>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label={t("phone")}><input name="phone" type="tel" defaultValue={b?.phone} className="input" /></Field>
        <Field label={t("orange")}><input name="orange_money_number" type="tel" defaultValue={b?.orange_money_number ?? ""} className="input" /></Field>
        <Field label={t("mtn")}><input name="mtn_money_number" type="tel" defaultValue={b?.mtn_money_number ?? ""} className="input" /></Field>
      </div>
    </>
  );
}

async function PickupFields({ p, boutiques }: { p?: P; boutiques: B[] }) {
  const t = await getTranslations("admin");
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t("city")}><input name="city" required defaultValue={p?.city} className="input" /></Field>
        <Field label={t("name")}><input name="name" required defaultValue={p?.name} className="input" /></Field>
      </div>
      <Field label={t("address")}><input name="address" defaultValue={p?.address} className="input" /></Field>
      <Field label={t("supplyingShop")}>
        <select name="boutique_id" defaultValue={p?.boutique_id ?? ""} className="input">
          <option value="">—</option>
          {boutiques.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={p ? p.active : true} className="size-5" /> {t("open")}
      </label>
    </>
  );
}

export default async function PlacesAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/lieux");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const [{ data: boutiques }, { data: pickups }] = await Promise.all([
    supabase.from("boutiques").select("id, name, city, address, phone, orange_money_number, mtn_money_number").order("city"),
    supabase.from("pickup_points").select("id, city, name, address, boutique_id, active").order("city").order("name"),
  ]);
  const bs = (boutiques ?? []) as B[];
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h1 className="text-xl font-bold text-primary">{t("shopsTitle")}</h1>
        <p className="text-sm text-ink/70">{t("shopsHelp")}</p>
        {bs.map((b) => (
          <AdminForm key={b.id} action={saveBoutique} testId="shop-form"><h2 className="font-semibold">{b.name}</h2><BoutiqueFields b={b} /></AdminForm>
        ))}
        <details className="card p-4">
          <summary className="cursor-pointer font-semibold text-primary">{t("newShop")}</summary>
          <AdminForm action={saveBoutique} className="mt-3 space-y-3" resetOnSuccess><BoutiqueFields /></AdminForm>
        </details>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-primary">{t("pickupsTitle")}</h2>
        {(pickups ?? []).map((p) => (
          <AdminForm key={p.id} action={savePickup} testId="pickup-form"><PickupFields p={p as P} boutiques={bs} /></AdminForm>
        ))}
        <details className="card p-4">
          <summary className="cursor-pointer font-semibold text-primary">{t("newPickup")}</summary>
          <AdminForm action={savePickup} className="mt-3 space-y-3" resetOnSuccess><PickupFields boutiques={bs} /></AdminForm>
        </details>
      </section>
    </div>
  );
}
