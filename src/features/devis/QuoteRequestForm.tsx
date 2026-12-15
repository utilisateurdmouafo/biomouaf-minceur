"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { requestQuote } from "./actions";

export function QuoteRequestForm({ loggedIn }: { loggedIn: boolean }) {
  const t = useTranslations("quotes");
  const tc = useTranslations("common");
  const [kind, setKind] = useState<"programme" | "gros">("programme");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [pending, start] = useTransition();
  if (state === "sent") return <p className="rounded-xl bg-primary/10 p-3 text-sm" role="status">{t("sent")}</p>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => setState((await requestQuote(kind, details)).ok ? "sent" : "error")); }}>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-semibold">{t("kind")}</legend>
        {(["programme", "gros"] as const).map((k) => (
          <label key={k} className={`card flex cursor-pointer items-start gap-2 p-3 ${kind === k ? "ring-2 ring-primary" : ""}`}>
            <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="mt-1 accent-[var(--brand-primary)]" />
            <span className="min-w-0"><span className="block text-sm font-semibold">{t(k)}</span><span className="block text-xs text-ink/60">{t(`${k}Hint`)}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{t("details")}</span>
        <textarea name="details" rows={5} className="input py-2" placeholder={t("detailsPlaceholder")} value={details} onChange={(e) => setDetails(e.target.value)} required minLength={5} />
      </label>
      {state === "error" && <p role="alert" className="text-sm text-red-700">{tc("error")}</p>}
      {loggedIn ? <button className="btn-primary w-full" disabled={pending}>{t("send")}</button>
        : <Link href={{ pathname: "/connexion", query: { next: "/devis" } }} className="btn-primary w-full">{t("login")}</Link>}
    </form>
  );
}
