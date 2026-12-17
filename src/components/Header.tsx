import { getLocale, getTranslations } from "next-intl/server";
import { brand, type Locale } from "@/config/brand";
import { getProfile } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { getProducts, getSpaces } from "@/features/catalogue/queries";
import { SiteHeader } from "./SiteHeader";

/** En-tête : rassemble côté serveur ce que la barre et le menu affichent (compte, espaces, promos, notifications). */
export async function Header() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("nav");
  const tn = await getTranslations("notifications");
  const profile = await getProfile();
  const supabase = await createClient();
  const [spaces, products, unread] = await Promise.all([
    getSpaces(locale).catch(() => []),
    getProducts(locale).catch(() => []),
    profile ? supabase.rpc("unread_notifications_count").then(({ data }) => (typeof data === "number" ? data : 0)) : Promise.resolve(0),
  ]);
  const promoCount = products.filter((p) => p.promoPercent > 0).length;
  const isPro = !!profile && profile.role !== "client";
  return (
    <SiteHeader
      logo={brand.logo}
      brandName={brand.name}
      phone={brand.contact.phone}
      loggedIn={!!profile}
      accountHref={profile && !isPro ? "/compte" : "/connexion"}
      proHref={isPro ? homeForRole(profile!.role) : null}
      unread={unread}
      role={profile?.role}
      userId={profile?.id}
      whoami={profile ? {
        name: t("connectedAs", { name: (profile.full_name || "").trim().split(/\s+/)[0] || profile.phone || "" }),
        role: t(`roleNames.${profile.role}` as "roleNames.client"),
      } : null}
      promoCount={promoCount}
      spaces={spaces.map((s) => ({ slug: s.slug, name: s.name }))}
      labels={{
        home: t("home"), shop: t("shop"), promos: t("promos"), appointment: t("appointment"), quote: t("quote"), results: t("results"),
        account: t("account"), login: t("login"), cart: t("cart"), pro: t("pro"), menu: t("menu"), closeMenu: t("closeMenu"), logout: t("logout"),
        myOrders: t("myOrders"), language: t("language"), whatsapp: t("whatsapp"), call: t("call"), contact: t("contact"),
        mainNav: t("mainNav"), bookAppointment: (await getTranslations("home"))("bookAppointment"),
        requestQuote: (await getTranslations("home"))("requestQuote"), spaces: (await getTranslations("home"))("spaces"),
        bell: tn("bell", { count: unread }),
      }}
    />
  );
}
