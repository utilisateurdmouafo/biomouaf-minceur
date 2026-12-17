import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getAppointments } from "@/features/rdv/queries";
import { StaffAppointment } from "@/features/rdv/StaffAppointment";
import { Examples } from "@/features/exemples/Examples";

export default async function DietAgenda({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["dieteticien", "dieteticienne_principale", "gerant"], "/pro/dieteticien");
  const [list, followUp] = await Promise.all([getAppointments({ upcoming: true }), getAppointments({ followUp: true })]);
  const t = await getTranslations("pro.diet");
  const all = profile.role !== "dieteticien";
  return (
    <div className="mx-auto max-w-xl space-y-3">
      {followUp.length > 0 && (
        <section className="space-y-2" data-testid="follow-up">
          <h2 className="text-lg font-bold text-accent">{t("followUp")}</h2>
          <p className="text-sm text-ink/70">{t("followUpHint")}</p>
          <ul className="space-y-2">{followUp.map((a) => <StaffAppointment key={a.id} a={a} showBoutique={all} canEdit canValidate={false} />)}</ul>
        </section>
      )}
      <h1 className="text-xl font-bold text-primary">{t("upcoming")}{all ? ` · ${t("allBoutiques")}` : ""}</h1>
      {list.length === 0 ? <Examples kind="agenda" fallback={<p className="text-sm text-ink/70">{t("none")}</p>} /> : (
        <ul className="space-y-2">{list.map((a) => <StaffAppointment key={a.id} a={a} showBoutique={all} canEdit canValidate={false} />)}</ul>
      )}
    </div>
  );
}
