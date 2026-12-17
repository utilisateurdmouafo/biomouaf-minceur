"use client";
import { useEffect, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { localDay } from "@/lib/dates";
import { formatFcfa } from "@/lib/money";
import { bookAppointment, getFreeSlots, type Slot } from "./actions";
import { MonthCalendar } from "./MonthCalendar";
import { cashoutFee, type CashoutFeeSettings } from "@/features/commandes/cashout-fee";

const HQ_CITY = "Yaoundé";
type Boutique = { id: string; name: string; city: string; orange: string | null; mtn: string | null };

export function BookingForm({ boutiques, prices, loggedIn, cashout }: { boutiques: Boutique[]; prices: { bilan: number; suivi: number }; loggedIn: boolean; cashout: CashoutFeeSettings }) {
  const t = useTranslations("rdv");
  const format = useFormatter();
  const router = useRouter();
  const today = useMemo(() => localDay(0), []);
  // Yaoundé (siège, Odza) en premier
  const cities = useMemo(() => [...new Set(boutiques.map((b) => b.city))].sort((a, b) => Number(b === HQ_CITY) - Number(a === HQ_CITY)), [boutiques]);
  const [city, setCity] = useState(cities[0] ?? "");
  const [type, setType] = useState<"bilan" | "suivi">("bilan");
  const [mode, setMode] = useState<"boutique" | "visio">("boutique");
  const [day, setDay] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [channel, setChannel] = useState<"whatsapp" | "meet">("whatsapp");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // En présentiel : la boutique de la ville choisie. En ligne : la boutique du siège (pas de ville à choisir).
  const boutiqueId = (mode === "boutique" ? boutiques.find((b) => b.city === city) : boutiques.find((b) => b.city === HQ_CITY) ?? boutiques[0])?.id ?? "";

  useEffect(() => {
    let cancelled = false;
    setSlots(null);
    setSlot(null);
    if (boutiqueId && day) getFreeSlots(boutiqueId, day).then((s) => !cancelled && setSlots(s));
    return () => { cancelled = true; };
  }, [boutiqueId, day]);

  const price = prices[type];
  const fee = cashoutFee(price, cashout);
  const time = (iso: string) => format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit", timeZone: brand.timezone });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return;
    setBusy(true);
    setError(null);
    const res = await bookAppointment({
      boutiqueId, startsAt: slot, type, mode, visioChannel: mode === "visio" ? channel : null,
      paymentChoice: "mobile_money", operator: null, paymentCode: null,
    });
    setBusy(false);
    if (res.ok) return router.push(`/compte/rendez-vous/${res.id}`);
    if (res.error === "taken") {
      setSlot(null);
      if (day) getFreeSlots(boutiqueId, day).then(setSlots);
    }
    setError(t(`errors.${res.error === "login" ? "unknown" : res.error}`));
  }

  const Choice = <T extends string>({ name, value, current, set, label, hint }: { name: string; value: T; current: T; set: (v: T) => void; label: string; hint?: string }) => (
    <label className={`card press flex cursor-pointer items-center gap-2 p-2.5 text-sm ${current === value ? "ring-2 ring-primary" : ""}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => set(value)} className="accent-[var(--brand-primary)]" />
      <span className="min-w-0">{label}{hint && <span className="block text-xs text-ink/60">{hint}</span>}</span>
    </label>
  );

  return (
    <form className="space-y-4" onSubmit={submit}>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-sm font-semibold">{t("type")}</legend>
        <div className="grid grid-cols-2 gap-1.5">
          <Choice name="type" value="bilan" current={type} set={setType} label={`${t("bilan")} · ${formatFcfa(prices.bilan)}`} hint={t("bilanHint")} />
          <Choice name="type" value="suivi" current={type} set={setType} label={`${t("suivi")} · ${formatFcfa(prices.suivi)}`} hint={t("suiviHint")} />
        </div>
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-sm font-semibold">{t("mode")}</legend>
        <div className="grid grid-cols-2 gap-1.5">
          <Choice name="mode" value="boutique" current={mode} set={setMode} label={t("inShop")} />
          <Choice name="mode" value="visio" current={mode} set={setMode} label={t("visio")} />
        </div>
      </fieldset>
      {mode === "boutique" && cities.length > 0 && (
        <fieldset className="space-y-1.5" data-testid="rdv-city">
          <legend className="mb-1 text-sm font-semibold">{t("city")}</legend>
          <div className="grid grid-cols-2 gap-1.5">
            {cities.map((c) => <Choice key={c} name="city" value={c} current={city} set={setCity} label={c} />)}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">{t("day")}</legend>
        {boutiqueId && <MonthCalendar boutiqueId={boutiqueId} today={today} selected={day} onSelect={setDay} />}
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">
          {day ? t("slotsOf", { date: format.dateTime(new Date(`${day}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long" }) }) : t("slots")}
        </legend>
        {!day ? (
          <p className="text-sm text-ink/70">{t("chooseDay")}</p>
        ) : slots === null ? (
          <p className="text-sm text-ink/70">…</p>
        ) : slots.length === 0 ? (
          <p className="text-sm text-ink/70">{t("noSlots")}</p>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {slots.map((s) => (
              <button key={s.startsAt} type="button" disabled={s.taken} data-testid="slot" data-taken={s.taken} aria-pressed={slot === s.startsAt}
                onClick={() => setSlot(s.startsAt)}
                className={`btn min-h-10 px-1 text-xs ${s.taken ? "bg-black/5 text-ink/30 line-through" : slot === s.startsAt ? "bg-primary text-white" : "bg-white ring-1 ring-black/10"}`}>
                {time(s.startsAt)}
                {s.taken && <span className="sr-only"> ({t("taken")})</span>}
              </button>
            ))}
          </div>
        )}
      </fieldset>

      {slot && (
        <div className="space-y-3">
          {mode === "visio" && (
            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-sm font-semibold">{t("channel")}</legend>
              <div className="grid grid-cols-2 gap-1.5">
                <Choice name="channel" value="whatsapp" current={channel} set={setChannel} label={t("whatsapp")} />
                <Choice name="channel" value="meet" current={channel} set={setChannel} label={t("meet")} />
              </div>
            </fieldset>
          )}
          <div className="space-y-1 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm" role="note" data-testid="rdv-prepaid">
            <p className="font-semibold">{t("payment")} · {formatFcfa(price + fee)}</p>
            <p>{t("prepaid", { amount: formatFcfa(price + fee), fee: formatFcfa(fee) })}</p>
            <p>{t("absenceRule")}</p>
          </div>
          <p className="text-xs text-ink/70">{t("cancelRule")}</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {loggedIn ? (
            <button className="btn-primary w-full" disabled={busy} data-testid="book-and-pay">{t("bookAndPay")}</button>
          ) : (
            <Link href={{ pathname: "/connexion", query: { next: "/rendez-vous" } }} className="btn-primary w-full">{t("login")}</Link>
          )}
        </div>
      )}
    </form>
  );
}
