"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { sendQuote } from "./actions";

export function QuoteResponseForm({ requestId, boutiques, initial }: {
  requestId: string; boutiques: { id: string; name: string }[]; initial: { amount: number; content: string; boutiqueId: string } | null;
}) {
  const t = useTranslations("quotes");
  const router = useRouter();
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [boutiqueId, setBoutiqueId] = useState(initial?.boutiqueId ?? boutiques[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="space-y-2 border-t border-black/5 pt-2" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await sendQuote(requestId, Number(amount.replace(/\s/g, "")), content, boutiqueId);
        setError(r.ok ? null : r.message);
        router.refresh();
      });
    }}>
      <label className="block space-y-1"><span>{t("amountLabel")}</span>
        <input name="amount" inputMode="numeric" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
      <label className="block space-y-1"><span>{t("content")}</span>
        <textarea name="content" rows={3} className="input py-2" value={content} onChange={(e) => setContent(e.target.value)} /></label>
      <label className="block space-y-1"><span>{t("boutique")}</span>
        <select name="boutique" className="input" value={boutiqueId} onChange={(e) => setBoutiqueId(e.target.value)}>
          {boutiques.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{t("sendQuote")}</button>
    </form>
  );
}
