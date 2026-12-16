"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

/** Erreur de chargement : message clair et bouton « Réessayer » au lieu d'une page blanche. */
export function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("pageError");
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="card mx-auto max-w-md space-y-3 p-5 text-center" role="alert" data-testid="page-error">
      <p className="font-semibold text-primary">{t("title")}</p>
      <p className="text-sm text-ink/70">{t("body")}</p>
      <button type="button" className="btn-primary w-full" disabled={pending}
        onClick={() => start(() => { router.refresh(); reset(); })}>{t("retry")}</button>
    </div>
  );
}
