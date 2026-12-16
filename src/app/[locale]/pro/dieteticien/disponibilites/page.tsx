import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { brand } from "@/config/brand";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AvailabilityForm, DeleteAvailability } from "@/features/rdv/AvailabilityForm";

export default async function Availability({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["dieteticien", "dieteticienne_principale", "gerant"], "/pro/dieteticien/disponibilites");
  const supabase = await createClient();
  const { data } = await supabase.from("availability").select("id, starts_at, ends_at").eq("dieteticien_id", profile.id)
    .gte("ends_at", new Date().toISOString()).order("starts_at");
  const t = await getTranslations("pro.diet");
  const format = await getFormatter();
  const f = (d: string, o: { weekday?: "short"; day?: "numeric"; month?: "short"; hour?: "2-digit"; minute?: "2-digit" }) => format.dateTime(new Date(d), { ...o, timeZone: brand.timezone });
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("availability")}</h1>
      <AvailabilityForm />
      {(data ?? []).length === 0 ? <p className="text-sm text-ink/70">{t("noAvailability")}</p> : (
        <ul className="space-y-1.5">
          {data!.map((a) => (
            <li key={a.id} className="card flex items-center justify-between gap-2 p-2.5 text-sm" data-testid="availability">
              <span>{f(a.starts_at, { weekday: "short", day: "numeric", month: "short" })} · {f(a.starts_at, { hour: "2-digit", minute: "2-digit" })} – {f(a.ends_at, { hour: "2-digit", minute: "2-digit" })}</span>
              <DeleteAvailability id={a.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
