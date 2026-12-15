import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatPhone } from "@/lib/phone";

type Section = { title: string; body: string };

function fill(s: string) {
  return s
    .replaceAll("{name}", brand.name)
    .replaceAll("{domain}", brand.domain)
    .replaceAll("{address}", brand.contact.address)
    .replaceAll("{email}", brand.contact.email)
    .replaceAll("{phone}", formatPhone(brand.contact.phone));
}

/** Page légale publique (confidentialité ou conditions), textes dans messages/*.json. */
export async function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  const sections = t.raw(`${kind}.sections`) as Section[];
  return (
    <article className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold text-primary">{t(`${kind}.title`)}</h1>
      <p className="text-xs text-ink/70">{t("updated")}</p>
      <p>{fill(t.raw(`${kind}.intro`) as string)}</p>
      {sections.map((s) => (
        <section key={s.title} className="space-y-1">
          <h2 className="font-semibold">{s.title}</h2>
          <p className="text-sm leading-relaxed text-ink/90">{fill(s.body)}</p>
        </section>
      ))}
    </article>
  );
}
