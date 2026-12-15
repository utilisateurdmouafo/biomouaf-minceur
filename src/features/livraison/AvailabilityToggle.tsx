"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { setAvailable } from "./actions";

export function AvailabilityToggle({ available: initial }: { available: boolean }) {
  const [available, setLocal] = useState(initial);
  const t = useTranslations("pro.livreur");
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <div className="card space-y-1 p-3">
      <label className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span>{available ? t("available") : t("unavailable")}</span>
        <input type="checkbox" role="switch" aria-label={t("available")} data-testid="available" className="size-6 accent-[var(--brand-primary)]"
          checked={available} onChange={(e) => { const v = e.target.checked; setLocal(v); start(async () => { const r = await setAvailable(v); if (!r.ok) setLocal(!v); router.refresh(); }); }} />
      </label>
      <p className="text-xs text-ink/60">{t("availableHint")}</p>
    </div>
  );
}
