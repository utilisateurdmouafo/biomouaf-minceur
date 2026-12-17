import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getProfile } from "@/lib/auth";
import { safeNext } from "@/lib/redirect";
import { NameForm } from "@/features/auth/NameForm";

/** Première connexion sans nom (connexion par numéro) : « Comment vous appelez-vous ? », une seule fois. */
export default async function WelcomePage({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { next } = await searchParams;
  const profile = await getProfile();
  if (!profile) return redirect({ href: "/connexion", locale });
  const target = safeNext(next) ?? "/";
  if (profile.full_name?.trim()) return redirect({ href: target, locale });
  const t = await getTranslations("login");
  return (
    <div className="mx-auto max-w-sm space-y-4 pt-4">
      <h1 className="page-title">{t("welcome")}</h1>
      <NameForm next={target} />
    </div>
  );
}
