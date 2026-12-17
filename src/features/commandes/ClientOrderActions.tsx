"use client";
import { useTranslations } from "next-intl";
import { cancelMyOrder } from "./client-actions";

/** Annuler tant que le paiement n'est pas validé (le stock est rendu). */
export function ClientOrderActions({ orderId, status }: { orderId: string; status: string }) {
  const t = useTranslations("orders");
  if (!["attente_paiement", "paiement_a_verifier", "paiement_refuse"].includes(status)) return null;
  return (
    <button
      type="button"
      className="btn w-full text-red-700 underline"
      onClick={async () => {
        if (!window.confirm(t("cancelConfirm"))) return;
        await cancelMyOrder(orderId);
      }}
    >
      {t("cancel")}
    </button>
  );
}
