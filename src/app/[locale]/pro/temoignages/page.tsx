import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { getAllTestimonials, type Testimonial } from "@/features/temoignages/queries";
import { ModerationButtons } from "@/features/temoignages/ModerationButtons";

export async function generateMetadata() {
  return { title: (await getTranslations("testimonials"))("proTitle") };
}

const TONE: Record<Testimonial["status"], { dot: string; badge: string }> = {
  en_attente: { dot: "bg-accent", badge: "bg-accent/10 text-accent" },
  valide: { dot: "bg-primary", badge: "bg-primary/10 text-primary-dark" },
  refuse: { dot: "bg-ink/40", badge: "bg-ink/5 text-ink/70" },
};

/** Modération : rien n'est publié tant que le gérant ou la diététicienne principale n'a pas validé. */
export default async function TestimonialsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant", "dieteticienne_principale"], "/pro/temoignages");
  const t = await getTranslations("testimonials");
  const format = await getFormatter();
  const all = (await getAllTestimonials()).filter((x) => !x.isExample);
  const groups: [Testimonial["status"], string][] = [["en_attente", t("pending")], ["valide", t("validated")], ["refuse", t("refused")]];
  const mode = { entiere: t("privacyFull"), visage_floute: t("privacyBlur"), corps: t("privacyBody") };
  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <h1 className="page-title">{t("proTitle")}</h1>
        <p className="max-w-prose text-[15px] text-ink/70">{t("proIntro")}</p>
        <Link href="/pro/temoignages/ajouter" className="btn-primary press min-h-11 w-full px-5 sm:w-auto" data-testid="add-received">＋ {t("addReceived")}</Link>
      </header>
      <nav className="flex gap-2 overflow-x-auto pb-1" data-scroll-x aria-label={t("proTitle")}>
        {groups.map(([status, label]) => (
          <a key={status} href={`#${status}`} className="chip border-primary/15 bg-white text-ink">
            <span className={`size-2 rounded-full ${TONE[status].dot}`} aria-hidden />
            {label}
            <span className={`rounded-full px-2 text-sm font-semibold ${TONE[status].badge}`}>{all.filter((x) => x.status === status).length}</span>
          </a>
        ))}
      </nav>
      {groups.map(([status, label]) => {
        const items = all.filter((x) => x.status === status);
        return (
          <section key={status} id={status} className="panel scroll-mt-24 space-y-4" data-testid={`moderation-${status}`}>
            <h2 className="section-title flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${TONE[status].dot}`} aria-hidden />
              {label}
              <span className={`rounded-full px-2.5 py-0.5 font-sans text-sm font-semibold ${TONE[status].badge}`}>{items.length}</span>
            </h2>
            {items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-primary/20 bg-primary/[0.03] px-4 py-6 text-center">
                <p className="text-2xl" aria-hidden>🌿</p>
                <p className="mt-1 font-medium text-ink/80">{t("noneTitle")}</p>
                {status === "en_attente" && <p className="mt-1 text-sm text-ink/60">{t("noneHint")}</p>}
              </div>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {items.map((x) => (
                  <li key={x.id} className="card overflow-hidden" data-testid="moderation-item">
                    <div className="grid grid-cols-2 gap-1 bg-primary/5 p-1">
                      {[x.before, x.after].map((src, i) => (
                        <figure key={i} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire */}
                          {src ? <img src={src} alt="" className="aspect-[4/5] w-full rounded-[14px] object-cover" /> : <div className="aspect-[4/5] rounded-[14px] bg-black/5" />}
                          <figcaption className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-sm">{i === 0 ? t("before") : t("after")}</figcaption>
                        </figure>
                      ))}
                    </div>
                    <div className="space-y-3 p-4">
                      <div>
                        <p className="font-serif text-lg leading-snug text-ink">{x.productName}</p>
                        <p className="mt-0.5 text-sm text-ink/70">
                          <span className="font-semibold text-ink">{x.displayName}</span>{x.city ? ` · ${x.city}` : ""} · {t("usedFor", { duration: x.duration })}
                        </p>
                      </div>
                      <blockquote className="rounded-xl border-l-4 border-primary/40 bg-primary/[0.04] px-3 py-2 text-[15px] italic text-ink/85">« {x.body} »</blockquote>
                      <div className="flex flex-wrap gap-1.5 text-xs text-ink/65">
                        <span className="rounded-full bg-ink/5 px-2.5 py-1">📷 {t("privacyLabel", { mode: mode[x.privacy] })}</span>
                        <span className="rounded-full bg-ink/5 px-2.5 py-1">✓ {t("consentAt", { date: format.dateTime(new Date(x.consentAt), { day: "numeric", month: "short", year: "numeric" }) })}</span>
                      </div>
                      <ModerationButtons id={x.id} status={x.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
