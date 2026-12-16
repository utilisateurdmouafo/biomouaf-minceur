import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginForm } from "@/features/auth/LoginForm";
import { GoogleButton } from "@/features/auth/GoogleButton";
import { safeNext } from "@/lib/redirect";
import { getProfile } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { homeForRole } from "@/lib/roles";

export async function generateMetadata() {
  const t = await getTranslations("login");
  return { title: t("title") };
}

/** Le champ numéro est toujours affiché ; l'envoi du code ne part que quand WhatsApp est branché (NEXT_PUBLIC_PHONE_LOGIN=1). */
const phoneReady = process.env.NEXT_PUBLIC_PHONE_LOGIN === "1";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; erreur?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { next, erreur } = await searchParams;
  const t = await getTranslations("login");
  const safe = safeNext(next);
  // Déjà connectée (par exemple après un double retour de Google) : pas de message d'erreur, on continue.
  const profile = await getProfile();
  if (profile) return redirect({ href: safe ?? homeForRole(profile.role), locale });
  return (
    <div className="mx-auto max-w-sm space-y-4 pt-4">
      <h1 className="page-title">{t("title")}</h1>
      <p className="text-sm text-ink/80">{t("googleIntro")}</p>
      {erreur && <p role="alert" className="text-sm text-red-700">{t("googleError")}</p>}
      <GoogleButton next={safe} />
      <p className="pt-2 text-center text-xs text-ink/70">{t("orPhone")}</p>
      <LoginForm next={safe} ready={phoneReady} />
    </div>
  );
}
