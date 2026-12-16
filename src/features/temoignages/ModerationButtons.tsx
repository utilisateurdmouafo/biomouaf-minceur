"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { deleteTestimonial, moderateTestimonial } from "./actions";

export function ModerationButtons({ id, status }: { id: string; status: "en_attente" | "valide" | "refuse" }) {
  const t = useTranslations("testimonials");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  if (confirm) {
    return (
      <div className="space-y-2 rounded-xl bg-red-50 p-2 text-sm">
        <p>{t("deleteConfirm")}</p>
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => run(() => deleteTestimonial(id))} className="btn min-h-9 flex-1 bg-red-700 px-3 text-xs text-white" data-testid="confirm-delete">{t("delete")}</button>
          <button type="button" onClick={() => setConfirm(false)} className="btn-outline min-h-11 flex-1 px-3 text-sm">{tc("cancel")}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {status !== "valide" && <button type="button" disabled={pending} onClick={() => run(() => moderateTestimonial(id, "valide"))} className="btn-primary min-h-11 flex-1 px-3 text-sm" data-testid="approve">{t("approve")}</button>}
      {status !== "refuse" && <button type="button" disabled={pending} onClick={() => run(() => moderateTestimonial(id, "refuse"))} className="btn-outline min-h-11 flex-1 px-3 text-sm" data-testid="refuse">{t("refuse")}</button>}
      <button type="button" disabled={pending} onClick={() => setConfirm(true)} className="btn min-h-11 px-3 text-sm text-red-700 underline" data-testid="delete-testimonial">{t("delete")}</button>
    </div>
  );
}
