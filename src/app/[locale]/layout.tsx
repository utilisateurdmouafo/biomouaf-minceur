import { Toaster } from "@/components/Toaster";
import { PageFade } from "@/components/PageFade";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { brand } from "@/config/brand";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Fraunces, Inter } from "next/font/google";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { VisitPing } from "@/features/trafic/VisitPing";
import "../globals.css";

// Titres en serif (noms de produits, titres de sections)
const titles = Fraunces({ subsets: ["latin"], variable: "--font-titles", display: "swap", weight: ["500", "600", "700"], style: ["normal", "italic"] });
// Texte courant en Inter, comme shop.tecdaut.be
const text = Inter({ subsets: ["latin"], variable: "--font-text", display: "swap" });

// Pages rendues à la demande : l'en-tête dépend de la session.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(`https://${brand.domain}`),
    title: { default: t("title", { brand: brand.name }), template: `%s · ${brand.name}` },
    description: t("description"),
    icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: brand.icons.png192, type: "image/png" }], apple: brand.icons.apple },
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: "default" },
    // Vérification du domaine pour Meta (WhatsApp Business), demandée le 16/12.
    other: { "facebook-domain-verification": "fre6ohvs7z00n4qsitu5bosnc7xytg" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: brand.colors.primary,
};

const brandVars = {
  "--brand-primary": brand.colors.primary,
  "--brand-primary-dark": brand.colors.primaryDark,
  "--brand-accent": brand.colors.accent,
  "--brand-background": brand.colors.background,
  "--brand-text": brand.colors.text,
} as React.CSSProperties;

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} style={brandVars} className={`${titles.variable} ${text.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <NextIntlClientProvider>
          <AnnouncementBar locale={locale} />
          <Header />
          <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 py-5 sm:px-6"><PageFade>{children}</PageFade></main>
          <Footer />
          <Toaster />
          <VisitPing />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
