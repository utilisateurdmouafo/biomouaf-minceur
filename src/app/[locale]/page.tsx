import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand } from "@/config/brand";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  return (
    <div className="space-y-5">
      <section className="card flex flex-col items-center gap-3 p-4 text-center" data-testid="banner">
        <Image src={brand.logo} alt={brand.name} width={64} height={64} priority />
        <p className="text-sm text-ink/80">{t("tagline")}</p>
        <div className="flex w-full flex-wrap justify-center gap-2">
          <Link href="/rendez-vous" className="btn-primary flex-1 basis-40">{t("bookAppointment")}</Link>
          <Link href="/devis" className="btn-outline flex-1 basis-40">{t("requestQuote")}</Link>
        </div>
      </section>
    </div>
  );
}
