import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TrafficDashboard, type Online, type Stats } from "@/features/trafic/TrafficDashboard";

/** Trafic du site : en ligne maintenant, visiteurs par jour / mois / an. */
export default async function TrafficPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/trafic");
  const t = await getTranslations("traffic");
  const supabase = await createClient();
  const [{ data: stats }, { data: online }] = await Promise.all([supabase.rpc("trafic_stats"), supabase.rpc("trafic_en_ligne")]);
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
      <TrafficDashboard initialStats={(stats as Stats) ?? null} initialOnline={(online as Online) ?? null} />
    </div>
  );
}
