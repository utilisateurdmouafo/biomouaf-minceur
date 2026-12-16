"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createExampleTestimonials, deleteExampleTestimonials } from "./actions";

export function ExampleButtons({ count }: { count: number }) {
  const t = useTranslations("testimonials");
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  return count === 0 ? (
    <button type="button" disabled={pending} onClick={() => run(createExampleTestimonials)} className="btn-outline min-h-9 px-4 text-xs" data-testid="add-examples">{t("addExamples")}</button>
  ) : (
    <button type="button" disabled={pending} onClick={() => run(deleteExampleTestimonials)} className="btn min-h-9 border border-red-700/40 px-4 text-xs text-red-700" data-testid="delete-examples">{t("deleteExamples")}</button>
  );
}
