import { getTranslations, setRequestLocale } from "next-intl/server";
import { getProfile } from "@/lib/auth";
import { getCheckoutData } from "@/features/commandes/checkout-data";
import { CartPage } from "@/features/panier/CartPage";

export async function generateMetadata() {
  return { title: (await getTranslations("cart"))("title") };
}

export default async function Panier({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [profile, data] = await Promise.all([getProfile(), getCheckoutData()]);
  return <CartPage data={data} profile={profile ? { name: profile.full_name, phone: profile.phone ?? "" } : null} />;
}
