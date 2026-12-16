"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveMyName } from "./actions";

export function NameForm({ next }: { next: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(saveMyName, { error: false });
  return (
    <form action={action} className="card space-y-3 p-4" data-testid="name-form">
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("namePrompt")}</span>
        <input name="full_name" required minLength={2} maxLength={80} autoComplete="name" autoFocus className="input" placeholder={t("namePlaceholder")} />
      </label>
      <p className="text-xs text-ink/70">{t("nameHint")}</p>
      {state.error && <p role="alert" className="text-sm text-red-700">{t("nameError")}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("sending") : t("save")}</button>
    </form>
  );
}
