import { getTranslations, setRequestLocale } from "next-intl/server";
import { getProfile } from "@/lib/auth";
import { QuoteRequestForm } from "@/features/devis/QuoteRequestForm";

export async function generateMetadata() {
  return { title: (await getTranslations("quotes"))("title") };
}

export default async function DevisPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("quotes");
  const profile = await getProfile();
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
      <p className="text-sm text-ink/70">{t("intro")}</p>
      <QuoteRequestForm loggedIn={!!profile} />
    </div>
  );
}
