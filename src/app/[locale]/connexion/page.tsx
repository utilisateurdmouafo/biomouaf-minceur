import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginForm } from "@/features/auth/LoginForm";
import { GoogleButton } from "@/features/auth/GoogleButton";

export async function generateMetadata() {
  const t = await getTranslations("login");
  return { title: t("title") };
}

/** Le formulaire par numéro reste disponible quand l'envoi de codes est branché (local, tests, plus tard WhatsApp). */
const phoneLogin = process.env.NEXT_PUBLIC_PHONE_LOGIN === "1";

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
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  return (
    <div className="mx-auto max-w-sm space-y-4 pt-4">
      <h1 className="text-2xl font-bold text-primary">{t("title")}</h1>
      <p className="text-sm text-ink/80">{t("googleIntro")}</p>
      {erreur && <p role="alert" className="text-sm text-red-700">{t("googleError")}</p>}
      <GoogleButton next={safeNext} />
      {phoneLogin && (
        <>
          <p className="pt-2 text-center text-xs text-ink/70">{t("orPhone")}</p>
          <LoginForm next={safeNext} />
        </>
      )}
    </div>
  );
}
