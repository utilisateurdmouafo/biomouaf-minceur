import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getAppointments } from "@/features/rdv/queries";
import { StaffAppointment } from "@/features/rdv/StaffAppointment";
import { Examples } from "@/features/exemples/Examples";

export default async function ShopAppointments({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["boutique", "gerant"], "/pro/boutique/rendez-vous");
  const [toCheck, upcoming] = await Promise.all([getAppointments({ paymentToCheck: true }), getAppointments({ upcoming: true })]);
  const t = await getTranslations("pro.diet");
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("paymentToCheck")}</h1>
      {toCheck.length === 0 ? <p className="text-sm text-ink/70">{t("nothingToCheck")}</p> : (
        <ul className="space-y-2">{toCheck.map((a) => <StaffAppointment key={a.id} a={a} showBoutique={profile.role === "gerant"} canEdit={false} canValidate />)}</ul>
      )}
      <h2 className="pt-2 text-lg font-bold text-primary">{t("upcoming")}</h2>
      {upcoming.length === 0 ? <Examples kind="agenda" fallback={<p className="text-sm text-ink/70">{t("none")}</p>} /> : (
        <ul className="space-y-2">{upcoming.map((a) => <StaffAppointment key={a.id} a={a} showBoutique={profile.role === "gerant"} canEdit={false} canValidate={false} />)}</ul>
      )}
    </div>
  );
}
