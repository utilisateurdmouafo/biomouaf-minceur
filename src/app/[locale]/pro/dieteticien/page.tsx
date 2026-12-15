import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getAppointments } from "@/features/rdv/queries";
import { StaffAppointment } from "@/features/rdv/StaffAppointment";

export default async function DietAgenda({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["dieteticien", "dieteticienne_principale", "gerant"], "/pro/dieteticien");
  const list = await getAppointments({ upcoming: true });
  const t = await getTranslations("pro.diet");
  const all = profile.role !== "dieteticien";
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("upcoming")}{all ? ` · ${t("allBoutiques")}` : ""}</h1>
      {list.length === 0 ? <p className="text-sm text-ink/60">{t("none")}</p> : (
        <ul className="space-y-2">{list.map((a) => <StaffAppointment key={a.id} a={a} showBoutique={all} canEdit canValidate={false} />)}</ul>
      )}
    </div>
  );
}
