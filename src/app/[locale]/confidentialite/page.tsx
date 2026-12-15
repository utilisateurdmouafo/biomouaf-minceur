import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/features/legal/LegalPage";

export async function generateMetadata() {
  const t = await getTranslations("legal");
  return { title: t("privacy.title") };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPage kind="privacy" />;
}
