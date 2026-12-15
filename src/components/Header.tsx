import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { getProfile } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";
import { LocaleSwitch } from "./LocaleSwitch";
import { CartLink } from "./CartLink";
import { NotificationBell } from "./NotificationBell";

export async function Header() {
  const t = await getTranslations("nav");
  const profile = await getProfile();
  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2" aria-label={brand.name}>
          <Image src={brand.logo} alt="" width={44} height={44} priority />
          <span className="truncate text-base font-bold text-primary">{brand.shortName}</span>
        </Link>
        <nav className="ml-auto flex items-center gap-1">
          <LocaleSwitch label={t("switchLocaleShort")} title={t("switchLocale")} />
          <CartLink label={t("cart")} />
          {profile && <NotificationBell />}
          {profile ? (
            <Link href={homeForRole(profile.role)} className="btn-outline min-h-9 px-3 text-xs" data-testid="account-link">
              {profile.role === "client" ? t("account") : t("pro")}
            </Link>
          ) : (
            <Link href="/connexion" className="btn-primary min-h-9 px-3 text-xs" data-testid="login-link">
              {t("login")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
