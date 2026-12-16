import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatPhone } from "@/lib/phone";
import { Link } from "@/i18n/navigation";

export async function Footer() {
  const t = await getTranslations("footer");
  const tl = await getTranslations("legal");
  return (
    <footer className="mt-8 border-t border-primary/10 bg-white/60">
      <div className="mx-auto max-w-[1080px] space-y-1 px-4 py-6 text-[15px] text-ink/80 sm:px-6">
        <p className="font-semibold text-primary">{brand.name}</p>
        {brand.contact.shops.map((a) => <p key={a}>{a}</p>)}
        <p>
          <a href={`tel:${brand.contact.phone}`} className="underline">{formatPhone(brand.contact.phone)}</a>
          {" · "}
          <a href={`mailto:${brand.contact.email}`} className="underline">{brand.contact.email}</a>
        </p>
        <p><a href={brand.contact.facebook} className="underline" target="_blank" rel="noopener">{t("follow")}</a></p>
        <p className="flex flex-wrap gap-x-4 pt-2 text-xs">
          <Link href="/confidentialite" className="underline">{tl("privacyLink")}</Link>
          <Link href="/conditions" className="underline">{tl("termsLink")}</Link>
        </p>
        <p className="text-xs" data-testid="legal-name">
          © {new Date().getFullYear()} {brand.legal.name} · {brand.legal.form} · RCCM {brand.legal.rccm}. {t("rights")}
        </p>
      </div>
    </footer>
  );
}
