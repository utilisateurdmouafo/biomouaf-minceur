import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatPhone } from "@/lib/phone";
import { Link } from "@/i18n/navigation";

export async function Footer() {
  const t = await getTranslations("footer");
  const tl = await getTranslations("legal");
  return (
    <footer className="mt-10 border-t border-primary/10 bg-white/70">
      <div className="mx-auto grid max-w-[1080px] gap-6 px-4 py-8 text-[15px] text-ink/75 sm:px-6 md:grid-cols-[1.1fr_2fr_1fr] md:gap-8">
        <div className="space-y-2">
          <p className="flex items-center gap-2.5 font-serif text-xl font-medium text-ink">
            <Image src={brand.logo} alt="" width={36} height={36} className="shrink-0" />
            {brand.name}
          </p>
          <p className="leading-relaxed">{t("tagline")}</p>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/50">{t("shops")}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {brand.contact.shops.map((a) => (
              <li key={a.city} className="rounded-2xl border border-primary/10 bg-white p-3.5" data-testid="footer-shop">
                <p className="font-semibold text-ink">{a.city}</p>
                <p className="mt-0.5 text-sm leading-snug">{a.label}</p>
                <a href={`tel:${a.phone}`} className="mt-2 inline-flex min-h-9 items-center font-semibold text-primary">{formatPhone(a.phone)}</a>
              </li>
            ))}
          </ul>
        </div>

        <address className="space-y-1 not-italic" data-testid="footer-contact">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/50">{t("contact")}</p>
          <p className="pt-1 font-semibold text-ink">{brand.legal.name}</p>
          <p>{brand.legal.city}</p>
          <p><a href={`tel:${brand.legal.phone}`} className="inline-flex min-h-9 items-center font-semibold text-primary">{formatPhone(brand.legal.phone)}</a></p>
          <p><a href={`mailto:${brand.contact.email}`} className="inline-flex min-h-9 items-center break-all hover:text-primary">{brand.contact.email}</a></p>
        </address>
      </div>
      <div className="border-t border-primary/10">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-2 px-4 py-4 text-xs text-ink/55 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p data-testid="legal-name">
            © {new Date().getFullYear()} {brand.legal.name} · {brand.legal.form} · RCCM {brand.legal.rccm}. {t("rights")}
          </p>
          <p className="flex gap-4">
            <Link href="/confidentialite" className="hover:text-primary">{tl("privacyLink")}</Link>
            <Link href="/conditions" className="hover:text-primary">{tl("termsLink")}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
