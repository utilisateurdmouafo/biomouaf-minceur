"use client";
import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function LocaleSwitch({ label, title }: { label: string; title: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const next = routing.locales.find((l) => l !== locale) ?? routing.defaultLocale;
  return (
    <button
      type="button"
      title={title}
      data-testid="locale-switch"
      className="btn min-h-9 whitespace-nowrap px-2.5 text-xs text-ink/80 hover:bg-black/5"
      onClick={() => router.replace(`${pathname}${search.size ? `?${search}` : ""}`, { locale: next })}
    >
      {label}
    </button>
  );
}
