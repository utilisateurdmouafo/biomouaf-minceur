import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { BookingForm } from "@/features/rdv/BookingForm";

export async function generateMetadata() {
  return { title: (await getTranslations("rdv"))("title") };
}

export default async function RendezVous({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const supabase = await createClient();
  const [{ data: boutiques }, { data: settings }, profile] = await Promise.all([
    supabase.rpc("booking_boutiques"),
    supabase.from("settings").select("price_bilan_fcfa, price_suivi_fcfa, cashout_fee_mode, cashout_fee_percent, cashout_fee_min_fcfa, cashout_fee_fixed_fcfa").single(),
    getProfile(),
  ]);
  const t = await getTranslations("rdv");
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="page-title">{t("title")}</h1>
      <p className="text-sm text-ink/70">{t("intro")}</p>
      <BookingForm
        boutiques={((boutiques ?? []) as { id: string; name: string; city: string; orange_money_number: string | null; mtn_money_number: string | null }[]).map((b) => ({ id: b.id, name: b.name, city: b.city, orange: b.orange_money_number, mtn: b.mtn_money_number }))}
        prices={{ bilan: settings?.price_bilan_fcfa ?? 0, suivi: settings?.price_suivi_fcfa ?? 0 }}
        loggedIn={!!profile}
        cashout={{ mode: (settings?.cashout_fee_mode ?? "aucun") as "pourcent" | "fixe" | "aucun", percent: Number(settings?.cashout_fee_percent ?? 0), minFcfa: settings?.cashout_fee_min_fcfa ?? 0, fixedFcfa: settings?.cashout_fee_fixed_fcfa ?? 0 }}
      />
    </div>
  );
}
