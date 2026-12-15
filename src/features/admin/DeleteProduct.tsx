"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "@/lib/toast";
import { deleteProduct } from "./actions";

/** Suppression en deux temps : un bouton, puis une confirmation dans la page (pas de fenêtre du navigateur). */
export function DeleteProduct({ productId, name }: { productId: string; name: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <section className="card space-y-3 border border-red-200 p-4" data-testid="delete-product">
      {!asking ? (
        <button type="button" className="btn w-full text-red-700 ring-1 ring-red-200 hover:bg-red-50 sm:w-auto" onClick={() => setAsking(true)}>
          {t("deleteProduct")}
        </button>
      ) : (
        <>
          <p className="text-sm font-medium">{t("deleteConfirm", { name })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} className="btn bg-red-700 text-white hover:bg-red-800"
              onClick={() => start(async () => {
                const r = await deleteProduct(productId);
                if (!r.ok) return setFailed(true);
                toast(t(r.mode === "archived" ? "archived" : "deleted"));
                router.push("/pro/gerant/produits");
              })}>
              {t("deleteYes")}
            </button>
            <button type="button" className="btn ring-1 ring-black/10" onClick={() => setAsking(false)}>{t("cancel")}</button>
          </div>
          {failed && <p role="alert" className="text-sm text-red-700">{t("errors.error")}</p>}
        </>
      )}
    </section>
  );
}
