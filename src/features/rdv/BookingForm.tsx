"use client";
import { useEffect, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { localDay } from "@/lib/dates";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { bookAppointment, getFreeSlots, type Slot } from "./actions";

type Boutique = { id: string; name: string; orange: string | null; mtn: string | null };

export function BookingForm({ boutiques, prices, loggedIn }: { boutiques: Boutique[]; prices: { bilan: number; suivi: number }; loggedIn: boolean }) {
  const t = useTranslations("rdv");
  const tc = useTranslations("cart");
  const format = useFormatter();
  const router = useRouter();
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => localDay(i + 1)), []);
  const [boutiqueId, setBoutiqueId] = useState(boutiques[0]?.id ?? "");
  const [type, setType] = useState<"bilan" | "suivi">("bilan");
  const [mode, setMode] = useState<"boutique" | "visio">("boutique");
  const [day, setDay] = useState(days[0]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [channel, setChannel] = useState<"whatsapp" | "meet">("whatsapp");
  const [payChoice, setPayChoice] = useState<"sur_place" | "mobile_money">("sur_place");
  const [operator, setOperator] = useState<"orange" | "mtn">("orange");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSlots(null);
    setSlot(null);
    if (boutiqueId) getFreeSlots(boutiqueId, day).then((s) => !cancelled && setSlots(s));
    return () => { cancelled = true; };
  }, [boutiqueId, day]);

  const pay = mode === "visio" ? "mobile_money" : payChoice;
  const boutique = boutiques.find((b) => b.id === boutiqueId);
  const number = boutique?.[operator] ?? null;
  const price = prices[type];
  const time = (iso: string) => format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit", timeZone: brand.timezone });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return;
    setBusy(true);
    setError(null);
    const res = await bookAppointment({
      boutiqueId, startsAt: slot, type, mode, visioChannel: mode === "visio" ? channel : null,
      paymentChoice: pay, operator: pay === "mobile_money" ? operator : null, paymentCode: pay === "mobile_money" ? code : null,
    });
    setBusy(false);
    if (res.ok) return router.push(`/compte?rdv=${res.id}`);
    if (res.error === "taken") {
      setSlot(null);
      getFreeSlots(boutiqueId, day).then(setSlots);
    }
    setError(t(`errors.${res.error === "login" ? "unknown" : res.error}`));
  }

  const Choice = <T extends string>({ name, value, current, set, label }: { name: string; value: T; current: T; set: (v: T) => void; label: string }) => (
    <label className={`card press flex cursor-pointer items-center gap-2 p-2.5 text-sm ${current === value ? "ring-2 ring-primary" : ""}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => set(value)} className="accent-[var(--brand-primary)]" />
      <span className="min-w-0">{label}</span>
    </label>
  );

  return (
    <form className="space-y-4" onSubmit={submit}>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-sm font-semibold">{t("boutique")}</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {boutiques.map((b) => <Choice key={b.id} name="boutique" value={b.id} current={boutiqueId} set={setBoutiqueId} label={b.name} />)}
        </div>
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-sm font-semibold">{t("type")}</legend>
        <div className="grid grid-cols-2 gap-1.5">
          <Choice name="type" value="bilan" current={type} set={setType} label={`${t("bilan")} · ${formatFcfa(prices.bilan)}`} />
          <Choice name="type" value="suivi" current={type} set={setType} label={`${t("suivi")} · ${formatFcfa(prices.suivi)}`} />
        </div>
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-sm font-semibold">{t("mode")}</legend>
        <div className="grid grid-cols-2 gap-1.5">
          <Choice name="mode" value="boutique" current={mode} set={setMode} label={t("inShop")} />
          <Choice name="mode" value="visio" current={mode} set={setMode} label={t("visio")} />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">{t("day")}</legend>
        <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" data-scroll-x>
          {days.map((d) => (
            <button key={d} type="button" data-testid="day" data-day={d} onClick={() => setDay(d)}
              className={`btn min-h-12 shrink-0 flex-col gap-0 px-3 text-xs leading-tight ${d === day ? "bg-primary text-white" : "bg-white ring-1 ring-black/10"}`}>
              <span>{format.dateTime(new Date(`${d}T12:00:00Z`), { weekday: "short" })}</span>
              <span className="font-bold">{format.dateTime(new Date(`${d}T12:00:00Z`), { day: "numeric", month: "short" })}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">{t("slots")}</legend>
        {slots === null ? (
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
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-sm font-semibold">{t("payment")} · {formatFcfa(price)}</legend>
            {mode === "visio" ? (
              <p className="text-sm text-ink/70">{t("visioPay")}</p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                <Choice name="pay" value="sur_place" current={payChoice} set={setPayChoice} label={t("payOnSite")} />
                <Choice name="pay" value="mobile_money" current={payChoice} set={setPayChoice} label={t("payNow")} />
              </div>
            )}
          </fieldset>
          {pay === "mobile_money" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <Choice name="operator" value="orange" current={operator} set={setOperator} label={tc("orange")} />
                <Choice name="operator" value="mtn" current={operator} set={setOperator} label={tc("mtn")} />
              </div>
              {number ? (
                <p className="text-sm">{t("payInstructions", { amount: formatFcfa(price), number: formatPhone(number), operator: tc(operator) })}</p>
              ) : (
                <p className="text-sm text-red-700">{tc("noNumber")}</p>
              )}
              <input name="paymentCode" className="input" placeholder={t("code")} aria-label={t("code")} value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} />
            </div>
          )}
          <p className="text-xs text-ink/70">{t("cancelRule")}</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {loggedIn ? (
            <button className="btn-primary w-full" disabled={busy || (pay === "mobile_money" && (!number || code.trim().length < 4))}>{t("confirm")}</button>
          ) : (
            <Link href={{ pathname: "/connexion", query: { next: "/rendez-vous" } }} className="btn-primary w-full">{t("login")}</Link>
          )}
        </div>
      )}
    </form>
  );
}
