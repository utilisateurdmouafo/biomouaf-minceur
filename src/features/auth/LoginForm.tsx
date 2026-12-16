"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/browser";
import { normalizePhone } from "@/lib/phone";
import { completeLogin } from "./actions";

export function LoginForm({ next, ready = true }: { next: string | null; ready?: boolean }) {
  const t = useTranslations("login");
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
    const normalized = normalizePhone(phone);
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
          <span className="shrink-0 whitespace-nowrap rounded-xl bg-black/5 px-3 py-2.5 text-sm">+237</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required className="input" placeholder={t("phonePlaceholder")} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {soon && <p role="status" className="rounded-xl bg-gold/15 p-3 text-sm text-ink" data-testid="phone-soon">{t("phoneSoon")}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? t("sending") : t("sendCode")}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-3">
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
