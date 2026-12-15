import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginForm } from "@/features/auth/LoginForm";

export async function generateMetadata() {
  const t = await getTranslations("login");
  return { title: t("title") };
}

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { next } = await searchParams;
  const t = await getTranslations("login");
  return (
    <div className="mx-auto max-w-sm space-y-4 pt-4">
      <h1 className="text-2xl font-bold text-primary">{t("title")}</h1>
      <p className="text-sm text-ink/80">{t("intro")}</p>
      <LoginForm next={next && next.startsWith("/") && !next.startsWith("//") ? next : null} />
    </div>
  );
}
