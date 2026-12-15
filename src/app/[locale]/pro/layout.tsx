import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import type { Role } from "@/lib/roles";
import { logout } from "@/features/auth/actions";

const NAV: Record<Exclude<Role, "client">, { href: string; key: string }[]> = {
  boutique: [{ href: "/pro/boutique", key: "orders" }, { href: "/pro/boutique/rendez-vous", key: "agenda" }, { href: "/pro/boutique/stock", key: "stock" }],
  livreur: [{ href: "/pro/livreur", key: "deliveries" }],
  dieteticien: [{ href: "/pro/dieteticien", key: "agenda" }, { href: "/pro/dieteticien/disponibilites", key: "availability" }, { href: "/pro/dieteticien/clients", key: "clients" }],
  dieteticienne_principale: [{ href: "/pro/dieteticien", key: "agenda" }, { href: "/pro/dieteticien/disponibilites", key: "availability" }, { href: "/pro/dieteticien/clients", key: "clients" }, { href: "/pro/devis", key: "quotes" }],
  gerant: [
    { href: "/pro/boutique", key: "orders" }, { href: "/pro/boutique/rendez-vous", key: "agenda" }, { href: "/pro/gerant/produits", key: "products" }, { href: "/pro/boutique/stock", key: "stock" }, { href: "/pro/gerant/espaces", key: "spaces" }, { href: "/pro/gerant/equipe", key: "team" },
    { href: "/pro/gerant/lieux", key: "places" }, { href: "/pro/gerant/zones", key: "zones" }, { href: "/pro/gerant/reglages", key: "settings" }, { href: "/pro/devis", key: "quotes" },
  ],
};

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole(["boutique", "livreur", "dieteticien", "dieteticienne_principale", "gerant"], "/pro");
  const t = await getTranslations("pro.nav");
  const tn = await getTranslations("nav");
  const links = NAV[profile.role as Exclude<Role, "client">];
  return (
    <div className="space-y-4">
      <nav className="-mx-3 flex gap-1 overflow-x-auto px-3 pb-1" data-scroll-x>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="btn shrink-0 min-h-9 bg-white px-3 text-xs ring-1 ring-black/10">{t(l.key as "orders")}</Link>
        ))}
        <form action={logout} className="ml-auto shrink-0">
          <button className="btn min-h-9 px-3 text-xs text-ink/70 underline">{tn("logout")}</button>
        </form>
      </nav>
      {children}
    </div>
  );
}
