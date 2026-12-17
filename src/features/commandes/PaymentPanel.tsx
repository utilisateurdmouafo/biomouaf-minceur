"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { resubmitPayment } from "./client-actions";
import { payAppointment } from "@/features/rdv/actions";
import { extractPaymentCode, looksLikePaymentCode, USSD_MENU, type Operator } from "./payment-code";

type Props = { kind?: "order" | "rdv"; orderId: string; total: number; numbers: { orange: string | null; mtn: string | null }; refusedReason: string | null };

function CopyButton({ value, label, testId }: { value: string; label: string; testId: string }) {
  const t = useTranslations("pay");
  const [done, setDone] = useState(false);
  return (
    <button type="button" data-testid={testId}
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); } catch { /* ancien navigateur : la valeur reste affichée */ }
        setDone(true); setTimeout(() => setDone(false), 2000);
      }}
      className="btn min-h-10 shrink-0 border border-primary/30 bg-white px-3 text-sm text-primary-dark">
      {done ? `✓ ${t("copied")}` : label}
    </button>
  );
}

/** Paiement d'une commande déjà enregistrée : copier numéro et montant, ouvrir le menu de l'opérateur, coller le SMS. */
export function PaymentPanel({ kind = "order", orderId, total, numbers, refusedReason }: Props) {
  const t = useTranslations("pay");
  const tc = useTranslations("cart");
  const [operator, setOperator] = useState<Operator>(numbers.orange ? "orange" : "mtn");
  const [sms, setSms] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const number = numbers[operator];
  const amount = String(total);
  const shape = code ? looksLikePaymentCode(code, operator) : true;

  return (
    <form className="card space-y-4 p-4" data-testid="payment-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setError(null);
        const res = kind === "rdv" ? await payAppointment(orderId, operator, code) : await resubmitPayment(orderId, operator, code);
        setBusy(false);
        if (!res.ok) setError(tc(`errors.${res.error}`));
      }}>
      {refusedReason !== null
        ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{t("refused", { reason: refusedReason })}</p>
        : <p className="rounded-xl bg-primary/10 p-3 text-sm" data-testid="reserved">{t(kind === "rdv" ? "reservedRdv" : "reserved")}</p>}

      <ol className="space-y-4">
        <li className="space-y-2">
          <p className="font-semibold">{t("step1")}</p>
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="sr-only">{tc("operator")}</legend>
            {(["orange", "mtn"] as const).map((op) => (
              <label key={op} className={`card flex cursor-pointer items-center gap-2 p-3 text-sm ${operator === op ? "ring-2 ring-primary" : ""}`}>
                <input type="radio" name="operator" value={op} checked={operator === op} onChange={() => { setOperator(op); setCode(extractPaymentCode(sms, op)); }} className="accent-[var(--brand-primary)]" />
                {tc(op)}
              </label>
            ))}
          </fieldset>
        </li>
        {number ? (
          <>
            <li className="space-y-2">
              <p className="font-semibold">{t("step2", { code: USSD_MENU[operator].code })}</p>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/[0.03] p-2.5">
                <div className="min-w-0"><p className="text-xs text-ink/60">{t("amount")}</p><p className="text-lg font-bold" data-testid="pay-amount">{formatFcfa(total)}</p></div>
                <CopyButton value={amount} label={t("copyAmount")} testId="copy-amount" />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/[0.03] p-2.5">
                <div className="min-w-0"><p className="text-xs text-ink/60">{t("number", { operator: tc(operator) })}</p><p className="text-lg font-bold" data-testid="pay-number">{formatPhone(number)}</p></div>
                <CopyButton value={number.replace(/^\+?237/, "")} label={t("copyNumber")} testId="copy-number" />
              </div>
              <a href={USSD_MENU[operator].href} className="btn-primary min-h-12 w-full text-base" data-testid="open-operator">
                📱 {t("open", { code: USSD_MENU[operator].code })}
              </a>
            </li>
            <li className="space-y-2">
              <label className="block space-y-1">
                <span className="font-semibold">{t("step3")}</span>
                <textarea name="sms" rows={3} className="input py-2" placeholder={t("smsPlaceholder")} value={sms}
                  onChange={(e) => { setSms(e.target.value); setCode(extractPaymentCode(e.target.value, operator)); }} data-testid="sms" />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-medium">{t("codeLabel")}</span>
                <input name="paymentCode" className="input" placeholder={operator === "orange" ? "PP241217.0930.A12345" : "9876543210"} value={code}
                  onChange={(e) => setCode(e.target.value)} autoComplete="off" required minLength={4} data-testid="payment-code" />
              </label>
              {code && (shape
                ? <p className="text-sm font-medium text-primary-dark" data-testid="code-ok">✓ {t("codeOk")}</p>
                : <p className="text-sm font-medium text-accent" data-testid="code-warning">⚠️ {t(operator === "orange" ? "codeShapeOrange" : "codeShapeMtn")}</p>)}
            </li>
            <li className="space-y-2">
              <p className="font-semibold">{t("step4")}</p>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <button className="btn-primary min-h-12 w-full text-base" disabled={busy || code.trim().length < 4} data-testid="send-code">
                {busy ? tc("placing") : t("send")}
              </button>
            </li>
            <li><p className="font-semibold">{t("step5")}</p><p className="text-sm text-ink/70">{t(kind === "rdv" ? "step5RdvHint" : "step5Hint")}</p></li>
          </>
        ) : (
          <li><p className="text-sm text-red-700">{tc("noNumber")}</p></li>
        )}
      </ol>
    </form>
  );
}
