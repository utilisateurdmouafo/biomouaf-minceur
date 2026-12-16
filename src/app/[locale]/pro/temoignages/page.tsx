import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { Link } from "@/i18n/navigation";
import { getAllTestimonials, type Testimonial } from "@/features/temoignages/queries";
import { ModerationButtons } from "@/features/temoignages/ModerationButtons";
import { ExampleButtons } from "@/features/temoignages/ExampleButtons";

export async function generateMetadata() {
  return { title: (await getTranslations("testimonials"))("proTitle") };
}

/** Modération : rien n'est publié tant que le gérant ou la diététicienne principale n'a pas validé. */
export default async function TestimonialsAdmin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant", "dieteticienne_principale"], "/pro/temoignages");
  const t = await getTranslations("testimonials");
  const format = await getFormatter();
  const everything = await getAllTestimonials();
  const examples = everything.filter((x) => x.isExample);
  const all = everything.filter((x) => !x.isExample);
  const groups: [Testimonial["status"], string][] = [["en_attente", t("pending")], ["valide", t("validated")], ["refuse", t("refused")]];
  const mode = { entiere: t("privacyFull"), visage_floute: t("privacyBlur"), corps: t("privacyBody") };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-primary">{t("proTitle")}</h1>
        <Link href="/pro/temoignages/ajouter" className="btn-primary min-h-10 px-4 text-sm" data-testid="add-received">{t("addReceived")}</Link>
      </div>
      {groups.map(([status, label]) => {
        const items = all.filter((x) => x.status === status);
        return (
          <section key={status} className="space-y-2" data-testid={`moderation-${status}`}>
            <h2 className="font-semibold">{label} ({items.length})</h2>
            {items.length === 0 ? <p className="text-sm text-ink/60">{t("none")}</p> : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {items.map((x) => (
                  <li key={x.id} className="card space-y-2 p-3" data-testid="moderation-item">
                    <div className="grid grid-cols-2 gap-2">
                      {[x.before, x.after].map((src, i) => (
                        <figure key={i} className="space-y-1">
                          {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire */}
                          {src ? <img src={src} alt="" className="aspect-[4/5] w-full rounded-lg object-cover" /> : <div className="aspect-[4/5] rounded-lg bg-black/5" />}
                          <figcaption className="text-center text-xs text-ink/60">{i === 0 ? t("before") : t("after")}</figcaption>
                        </figure>
                      ))}
                    </div>
                    <p className="text-sm font-semibold">{x.productName}</p>
                    <p className="text-sm">{x.displayName}{x.city ? ` · ${x.city}` : ""} · {t("usedFor", { duration: x.duration })}</p>
                    <p className="text-sm text-ink/80">{x.body}</p>
                    <p className="text-xs text-ink/60">{t("privacyLabel", { mode: mode[x.privacy] })} · {t("consentAt", { date: format.dateTime(new Date(x.consentAt), { day: "numeric", month: "short", year: "numeric" }) })}</p>
                    <ModerationButtons id={x.id} status={x.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <section className="card space-y-2 p-4" data-testid="examples">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("examples")} ({examples.length})</h2>
          <ExampleButtons count={examples.length} />
        </div>
        <p className="text-xs text-ink/60">{t("examplesHint")}</p>
        {examples.length > 0 && <p className="text-xs text-ink/70">{[...new Set(examples.map((x) => x.productName))].join(" · ")}</p>}
      </section>
    </div>
  );
}
