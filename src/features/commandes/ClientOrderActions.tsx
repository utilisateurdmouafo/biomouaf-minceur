"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { cancelMyOrder, resubmitPayment } from "./client-actions";

export function ClientOrderActions({ orderId, status, reason }: { orderId: string; status: string; reason: string | null }) {
  const t = useTranslations("orders");
  const tc = useTranslations("cart");
  const router = useRouter();
  const [operator, setOperator] = useState<"orange" | "mtn">("orange");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (status !== "paiement_a_verifier" && status !== "paiement_refuse") return null;

  return (
    <div className="space-y-3">
      {status === "paiement_refuse" && (
        <form
          className="card space-y-2 p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const res = await resubmitPayment(orderId, operator, code);
            setBusy(false);
            if (!res.ok) return setError(tc(`errors.${res.error}`));
            router.refresh();
          }}
        >
          <p role="alert" className="text-sm text-red-700">{t("rejected", { reason: reason ?? "" })}</p>
          <div className="grid grid-cols-2 gap-2">
            {(["orange", "mtn"] as const).map((op) => (
              <label key={op} className="flex items-center gap-2 text-sm">
                <input type="radio" checked={operator === op} onChange={() => setOperator(op)} /> {tc(op)}
              </label>
            ))}
          </div>
          <input className="input" placeholder={tc("code")} value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} />
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{t("resubmit")}</button>
        </form>
      )}
      <button
        type="button"
        className="btn w-full text-red-700 underline"
        onClick={async () => {
          if (!window.confirm(t("cancelConfirm"))) return;
          await cancelMyOrder(orderId);
          router.refresh();
        }}
      >
        {t("cancel")}
      </button>
    </div>
  );
}
