import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import type { Role } from "@/lib/roles";
import { logout } from "@/features/auth/actions";
import { ProNav } from "@/components/ProNav";
import { PushToggle } from "@/features/push/PushToggle";

const GUIDE = { href: "/pro/guide", key: "guide" };

const NAV: Record<Exclude<Role, "client">, { href: string; key: string }[]> = {
  boutique: [{ href: "/pro/boutique", key: "orders" }, { href: "/pro/boutique/rendez-vous", key: "agenda" }, { href: "/pro/boutique/stock", key: "stock" }, GUIDE],
  livreur: [{ href: "/pro/livreur", key: "deliveries" }, GUIDE],
  dieteticien: [{ href: "/pro/dieteticien", key: "agenda" }, { href: "/pro/dieteticien/disponibilites", key: "availability" }, { href: "/pro/dieteticien/clients", key: "clients" }, GUIDE],
  dieteticienne_principale: [{ href: "/pro/dieteticien", key: "agenda" }, { href: "/pro/dieteticien/disponibilites", key: "availability" }, { href: "/pro/dieteticien/clients", key: "clients" }, { href: "/pro/devis", key: "quotes" }, { href: "/pro/temoignages", key: "testimonials" }, GUIDE],
  gerant: [
    { href: "/pro/boutique", key: "orders" }, { href: "/pro/dieteticien", key: "agenda" }, { href: "/pro/dieteticien/disponibilites", key: "availability" }, { href: "/pro/boutique/rendez-vous", key: "rdvPayments" }, { href: "/pro/gerant/produits", key: "products" }, { href: "/pro/boutique/stock", key: "stock" }, { href: "/pro/gerant/espaces", key: "spaces" }, { href: "/pro/gerant/equipe", key: "team" },
    { href: "/pro/gerant/lieux", key: "places" }, { href: "/pro/gerant/zones", key: "zones" }, { href: "/pro/gerant/reglages", key: "settings" }, { href: "/pro/gerant/trafic", key: "traffic" }, { href: "/pro/devis", key: "quotes" }, { href: "/pro/temoignages", key: "testimonials" },
    { href: "/pro/dieteticien/clients", key: "clients" }, { href: "/pro/livreur", key: "livreurView" }, { href: "/compte", key: "clientView" }, GUIDE,
  ],
};

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole(["boutique", "livreur", "dieteticien", "dieteticienne_principale", "gerant"], "/pro");
  const t = await getTranslations("pro.nav");
  const tn = await getTranslations("nav");
  const ta = await getTranslations("admin");
  const links = NAV[profile.role as Exclude<Role, "client">].map((l) => ({ href: l.href, label: t(l.key as "orders") }));
  return (
    <div className="space-y-4">
      <nav aria-label={tn("pro")}>
        <ProNav links={links} moreLabel={ta("moreTabs")}>
          <form action={logout} className="ml-auto shrink-0 pr-10 sm:pr-0">
            <button className="whitespace-nowrap px-3 py-2.5 text-sm text-ink/60 underline">{tn("logout")}</button>
          </form>
        </ProNav>
      </nav>
      {["gerant", "boutique", "livreur"].includes(profile.role) && <PushToggle />}
      {children}
    </div>
  );
}
