import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import type { Role } from "@/lib/roles";
import { Link } from "@/i18n/navigation";

type Topic = { title: string; steps: string[]; example: string };
type ProRole = Exclude<Role, "client">;

// Sujet du guide → page où l'action se fait, et rôles qui la voient.
const TOPICS: { key: string; href: string; roles: ProRole[] }[] = [
  { key: "payment", href: "/pro/boutique", roles: ["gerant", "boutique"] },
  { key: "delivery", href: "/pro/boutique", roles: ["gerant", "boutique"] },
  { key: "deliveries", href: "/pro/livreur", roles: ["livreur"] },
  { key: "product", href: "/pro/gerant/produits", roles: ["gerant"] },
  { key: "stock", href: "/pro/boutique/stock", roles: ["gerant", "boutique"] },
  { key: "agenda", href: "/pro/dieteticien", roles: ["gerant", "dieteticien", "dieteticienne_principale"] },
  { key: "closed", href: "/pro/gerant/reglages", roles: ["gerant"] },
  { key: "team", href: "/pro/gerant/equipe", roles: ["gerant"] },
  { key: "places", href: "/pro/gerant/lieux", roles: ["gerant"] },
  { key: "quotes", href: "/pro/devis", roles: ["gerant", "dieteticienne_principale"] },
  { key: "testimonials", href: "/pro/temoignages", roles: ["gerant", "dieteticienne_principale"] },
  { key: "settings", href: "/pro/gerant/reglages", roles: ["gerant"] },
  { key: "views", href: "/compte", roles: ["gerant"] },
];

export default async function GuidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["boutique", "livreur", "dieteticien", "dieteticienne_principale", "gerant"], "/pro/guide");
  const t = await getTranslations("guide");
  const all = t.raw("topics") as Record<string, Topic>;
  const topics = TOPICS.filter((x) => x.roles.includes(profile.role as ProRole));
  return (
    <div className="space-y-4" data-testid="guide">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
        <p className="text-sm text-ink/70">{t("intro")}</p>
      </div>
      <div className="space-y-2">
        {topics.map(({ key, href }, i) => {
          const topic = all[key];
          return (
            <details key={key} className="card group p-0" data-testid="guide-topic" data-key={key} open={i === 0}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold">
                <span>{topic.title}</span>
                <span aria-hidden className="shrink-0 text-ink/50 transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="space-y-3 px-4 pb-4">
                <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                  {topic.steps.map((s) => <li key={s}>{s}</li>)}
                </ol>
                <p className="rounded-xl border-2 border-dashed border-gold/60 px-3 py-2 text-sm">
                  <span className="mr-1 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-gold-ink">{t("example")}</span>
                  {topic.example}
                </p>
                <Link href={href} prefetch className="btn-primary inline-flex min-h-10 items-center px-4 text-sm" data-testid="guide-open">{t("open")}</Link>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
