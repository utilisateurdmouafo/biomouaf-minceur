"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/browser";
import { LOGIN_COUNTRIES, formatLoginPhone, normalizeLoginPhone } from "@/lib/phone";
import { waLink } from "@/lib/whatsapp";
import { completeLogin } from "./actions";

/** Numéro WhatsApp de la boutique auquel la cliente écrit « Code » (connexion sans vérification Meta). Vide : pas de bouton. */
const LOGIN_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_LOGIN_NUMBER ?? "";

export function LoginForm({ next, ready = true }: { next: string | null; ready?: boolean }) {
  const t = useTranslations("login");
  const locale = useLocale();
  const [country, setCountry] = useState<string>(LOGIN_COUNTRIES[0].code);
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [e164, setE164] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [soon, setSoon] = useState(false);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizeLoginPhone(phone, country);
    if (!normalized) return setError(t("invalidPhone"));
    // Envoi par WhatsApp pas encore activé : message clair, Google reste disponible
    if (!ready) return setSoon(true);
    setBusy(true);
    const { error } = await createClient().auth.signInWithOtp({ phone: normalized });
    setBusy(false);
    if (error) return setError(t("error"));
    setE164(normalized);
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error } = await createClient().auth.verifyOtp({ phone: e164, token: code.trim(), type: "sms" });
    if (error) {
      setBusy(false);
      return setError(t("invalidCode"));
    }
    await completeLogin(next);
  }

  return step === "phone" ? (
    <form onSubmit={sendCode} className="space-y-3">
      <label className="block space-y-1">
        <span className="text-sm font-medium">{t("phone")}</span>
        <div className="flex items-center gap-2">
          <select name="country" aria-label={t("country")} data-testid="login-country" className="w-[5.5rem] shrink-0 rounded-xl bg-black/5 px-2 py-2.5 text-sm" value={country} onChange={(e) => setCountry(e.target.value)}>
            {LOGIN_COUNTRIES.map((c) => <option key={c.code + c.fr} value={c.code}>+{c.code} {locale === "en" ? c.en : c.fr}</option>)}
          </select>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required className="input min-w-0" placeholder={country === LOGIN_COUNTRIES[0].code ? t("phonePlaceholder") : ""} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {soon && <p role="status" className="rounded-xl bg-gold/15 p-3 text-sm text-ink" data-testid="phone-soon">{t("phoneSoon")}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("sending") : t("sendCode")}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-3">
      {LOGIN_NUMBER && (
        <div className="space-y-2 rounded-xl bg-leaf/10 p-3" data-testid="wa-step">
          <p className="text-sm text-ink">{t("waStep", { phone: formatLoginPhone(e164) })}</p>
          <a className="btn-primary w-full py-2 text-center" href={waLink(LOGIN_NUMBER, t("waMessage"))} target="_blank" rel="noopener" data-testid="wa-open">{t("waOpen")}</a>
        </div>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-medium">{t("code")}</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" required className="input tracking-[0.3em]" value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{t("verify")}</button>
      <button type="button" className="btn w-full text-ink/70" onClick={() => setStep("phone")}>{t("changePhone")}</button>
    </form>
  );
}
