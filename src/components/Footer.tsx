import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatPhone } from "@/lib/phone";

export async function Footer() {
  const t = await getTranslations("footer");
  return (
    <footer className="mt-8 border-t border-black/5 bg-white/60">
      <div className="mx-auto max-w-5xl space-y-1 px-3 py-6 text-sm text-ink/80 sm:px-6">
        <p className="font-semibold text-primary">{brand.name}</p>
        <p>{brand.contact.address}</p>
        <p>
          <a href={`tel:${brand.contact.phone}`} className="underline">{formatPhone(brand.contact.phone)}</a>
          {" · "}
          <a href={`mailto:${brand.contact.email}`} className="underline">{brand.contact.email}</a>
        </p>
        <p><a href={brand.contact.facebook} className="underline" target="_blank" rel="noopener">{t("follow")}</a></p>
        <p className="pt-2 text-xs">© {new Date().getFullYear()} {brand.name}. {t("rights")}</p>
      </div>
    </footer>
  );
}
