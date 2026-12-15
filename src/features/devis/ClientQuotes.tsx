"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { acceptQuote, refuseQuote } from "./actions";

export type ClientQuote = {
  id: string; number: number; kind: "programme" | "gros"; details: string; status: "nouvelle" | "devis_envoye" | "acceptee" | "refusee";
  quote: { id: string; amount_fcfa: number; content: string; order_id: string | null; status: string; pay: { orange: string | null; mtn: string | null } } | null;
};

function QuoteCard({ q }: { q: ClientQuote }) {
  const t = useTranslations("quotes");
  const tc = useTranslations("cart");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [operator, setOperator] = useState<"orange" | "mtn">("orange");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const number = q.quote?.pay[operator];
  return (
    <li className="card space-y-2 p-3 text-sm" data-testid="my-quote">
      <p className="font-semibold">{t("request", { number: q.number })} · {t(q.kind)}</p>
      <p className="text-xs text-ink/70">{t(`status.${q.status}`)}</p>
      {q.quote && (
        <div className="space-y-1 rounded-xl bg-black/5 p-2">
          <p className="font-bold text-accent">{t("amount", { amount: formatFcfa(q.quote.amount_fcfa) })}</p>
          {q.quote.content && <p className="whitespace-pre-line">{q.quote.content}</p>}
        </div>
      )}
      {q.quote?.order_id && <Link className="underline" href={`/compte/commandes/${q.quote.order_id}`}>{t("seeOrder")}</Link>}
      {q.status === "devis_envoye" && q.quote && !open && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={() => setOpen(true)}>{t("accept")}</button>
          <button className="btn-outline" disabled={pending} onClick={() => start(async () => { await refuseQuote(q.quote!.id); router.refresh(); })}>{t("refuse")}</button>
        </div>
      )}
      {open && q.quote && (
        <form className="space-y-2" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await acceptQuote(q.quote!.id, operator, code);
            if (!r.ok) return setError(tc(`errors.${r.error}`));
            router.push(`/compte/commandes/${r.orderId}`);
          });
        }}>
          <div className="rounded-xl border border-accent/40 bg-accent/10 p-2 text-xs">{tc("noRefund")}</div>
          <div className="grid grid-cols-2 gap-2">
            {(["orange", "mtn"] as const).map((op) => (
              <label key={op} className="flex items-center gap-2"><input type="radio" checked={operator === op} onChange={() => setOperator(op)} /> {tc(op)}</label>
            ))}
          </div>
          {number ? <p>{t("payInstructions", { amount: formatFcfa(q.quote.amount_fcfa), number: formatPhone(number), operator: tc(operator) })}</p>
            : <p className="text-red-700">{tc("noNumber")}</p>}
          <input className="input" aria-label={t("code")} placeholder={t("code")} value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} />
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button className="btn-primary w-full" disabled={pending || !number}>{t("accept")}</button>
        </form>
      )}
    </li>
  );
}

export function ClientQuotes({ list }: { list: ClientQuote[] }) {
  const t = useTranslations("quotes");
  if (list.length === 0) return <p className="text-sm text-ink/70">{t("none")}</p>;
  return <ul className="space-y-2">{list.map((q) => <QuoteCard key={q.id} q={q} />)}</ul>;
}
