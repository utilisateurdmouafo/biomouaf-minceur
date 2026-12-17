"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { addAssessment } from "./actions";

export function AssessmentForm({ clientId }: { clientId: string }) {
  const t = useTranslations("assess");
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-2 p-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => { const r = await addAssessment(clientId, notes); if (r.ok) setNotes(""); });
    }}>
      <label className="block space-y-1 text-sm"><span>{t("notes")}</span>
        <textarea name="notes" rows={4} className="input py-2" value={notes} onChange={(e) => setNotes(e.target.value)} required /></label>
      <button className="btn-primary w-full" disabled={pending || !notes.trim()}>{t("save")}</button>
    </form>
  );
}
