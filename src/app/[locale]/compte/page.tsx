import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { logout } from "@/features/auth/actions";

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client"], "/compte");
  const t = await getTranslations("nav");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-primary">{t("account")}</h1>
      <p className="text-sm">{profile.full_name || profile.phone}</p>
      <form action={logout}>
        <button className="btn-outline">{t("logout")}</button>
      </form>
    </div>
  );
}
