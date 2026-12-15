"use client";
import { useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { FormState } from "./actions";
import { toast } from "@/lib/toast";

/** Formulaire d'administration : envoie, affiche « Enregistré » ou l'erreur, et peut ouvrir la fiche créée. */
export function AdminForm({ action, children, submit, openAfterCreate, className = "card space-y-3 p-4", testId, resetOnSuccess }: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submit?: string;
  openAfterCreate?: string;
  className?: string;
  testId?: string;
  resetOnSuccess?: boolean;
}) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (state?.ok) toast(t("saved"));
    if (state?.ok && state.id && openAfterCreate) router.push(`${openAfterCreate}/${state.id}`);
  }, [state, openAfterCreate, router, t]);
  const warn = state?.message?.startsWith("warn:") ? state.message.slice(5) : null;
  return (
    <form action={formAction} className={className} data-testid={testId} key={resetOnSuccess && state?.ok ? String(Math.random()) : undefined}>
      {children}
      {state && (
        <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-sm text-primary" : "text-sm text-red-700"}>
          {state.ok ? t("saved") : t(`errors.${state.message ?? "error"}` as "errors.error")}
        </p>
      )}
      {warn && <p className="text-sm text-accent">{t("photoWarning", { list: warn })}</p>}
      <button className="btn-primary w-full sm:w-auto" disabled={pending}>{pending ? t("saving") : (submit ?? t("save"))}</button>
    </form>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="block text-sm font-medium text-ink/80">{label}</span>
      {children}
    </label>
  );
}
