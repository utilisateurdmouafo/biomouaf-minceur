"use client";
import Image from "next/image";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { cart, useCart } from "./cart-store";
import { placeOrder, type PlaceOrderResult } from "@/features/commandes/place-order";
import type { CheckoutData } from "@/features/commandes/checkout-data";
import { cashoutFee } from "@/features/commandes/cashout-fee";

type Step = "cart" | "delivery" | "payment";
type Mode = "livraison" | "retrait";

export function CartPage({ data, profile }: { data: CheckoutData; profile: { name: string; phone: string } | null }) {
  const t = useTranslations("cart");
  const tp = useTranslations("pay");
  const router = useRouter();
  const items = useCart();
  const [step, setStep] = useState<Step>("cart");
  const [mode, setMode] = useState<Mode>("livraison");
  const [city, setCity] = useState("");
  const [quarterKey, setQuarterKey] = useState(""); // "<zoneId>|<quartier>"
  const [address, setAddress] = useState("");
  const [pickupId, setPickupId] = useState("");
  const [name, setName] = useState(profile?.name ?? "");
  const [phone, setPhone] = useState(profile?.phone ? formatPhone(profile.phone) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceOf = (i: { productId: string; priceFcfa: number }) => data.prices[i.productId] ?? i.priceFcfa;
  const subtotal = items.reduce((s, i) => s + priceOf(i) * i.qty, 0);
  const deliveryCities = useMemo(() => [...new Set(data.zones.map((z) => z.city))], [data.zones]);
  const pickupCities = useMemo(() => [...new Set(data.pickups.map((p) => p.city))], [data.pickups]);
  const [zoneId, quarter] = quarterKey ? quarterKey.split("|") : ["", ""];
  const zone = data.zones.find((z) => z.id === zoneId);
  const pickup = data.pickups.find((p) => p.id === pickupId);
  const fee = mode === "livraison" ? (zone?.feeFcfa ?? 0) : 0;
  const momoFee = cashoutFee(subtotal + fee, data.cashout);
  const total = subtotal + fee + momoFee;

  const boutiqueId = mode === "livraison" ? zone?.boutiqueId : pickup?.boutiqueId;
  // Articles que la boutique choisie n'a pas en quantité suffisante (vérifié avant de commander)
  const short = boutiqueId ? items.filter((i) => (data.stock[`${i.productId}|${boutiqueId}`] ?? 0) < i.qty) : [];
  const otherShop = (productId: string, qty: number) =>
    Object.keys(data.boutiques).find((b) => b !== boutiqueId && (data.stock[`${productId}|${b}`] ?? 0) >= qty);

  const deliveryValid = short.length === 0 &&
    name.trim().length >= 2 && phone.trim().length >= 9 && (mode === "livraison" ? !!zone && address.trim().length >= 3 : !!pickup);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res: PlaceOrderResult = await placeOrder({
      items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
      mode,
      pickupPointId: mode === "retrait" ? pickupId : null,
      zoneId: mode === "livraison" ? zoneId : null,
      quarter: mode === "livraison" ? quarter : null,
      address: mode === "livraison" ? address : null,
      contactName: name,
      contactPhone: phone,
    });
    if (res.ok) {
      cart.clear();
      router.push(`/compte/commandes/${res.orderId}`);
      return;
    }
    setBusy(false);
    setError(t(`errors.${res.error}`));
  }

  if (items.length === 0) {
    return (
      <div className="space-y-3 pt-4 text-center">
        <h1 className="page-title">{t("title")}</h1>
        <p className="text-sm text-ink/70">{t("empty")}</p>
        <Link href="/" className="btn-primary">{t("seeProducts")}</Link>
      </div>
    );
  }

  const Totals = (
    <dl className="space-y-1 text-sm" data-testid="totals">
      <div className="flex justify-between gap-2"><dt>{t("subtotal")}</dt><dd>{formatFcfa(subtotal)}</dd></div>
      {step !== "cart" && mode === "livraison" && zone && (
        <div className="flex justify-between gap-2"><dt>{t("deliveryFee")}</dt><dd>{formatFcfa(fee)}</dd></div>
      )}
      {step !== "cart" && momoFee > 0 && (
        <div className="flex justify-between gap-2" data-testid="momo-fee-line"><dt>{t("momoFee")}</dt><dd data-testid="momo-fee">{formatFcfa(momoFee)}</dd></div>
      )}
      {step !== "cart" && (
        <div className="flex justify-between gap-2 text-base font-bold"><dt>{t("total")}</dt><dd data-testid="total">{formatFcfa(total)}</dd></div>
      )}
    </dl>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="page-title">{t("title")}</h1>
      <ol className="flex gap-2 text-xs text-ink/70">
        {(["cart", "delivery", "payment"] as Step[]).map((s, i) => (
          <li key={s} className={s === step ? "font-bold text-primary" : ""}>{t(`step${i + 1}` as "step1")}</li>
        ))}
      </ol>

      {step === "cart" && (
        <section className="space-y-3">
          <ul className="space-y-2">
            {items.map((i) => (
              <li key={i.productId} className="card flex items-center gap-3 p-2" data-testid="cart-item">
                {i.image && <Image src={i.image} alt="" width={64} height={64} className="size-16 shrink-0 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium">{i.name}</p>
                  <p className="text-sm font-bold text-accent">{formatFcfa(priceOf(i) * i.qty)}</p>
                  <div className="mt-1 flex items-center gap-1">
                    <button type="button" className="btn min-h-8 w-8 border border-black/15 px-0" aria-label={t("decrease")} onClick={() => cart.setQty(i.productId, i.qty - 1)}>−</button>
                    <span className="w-7 text-center text-sm" data-testid="qty">{i.qty}</span>
                    <button type="button" className="btn min-h-8 w-8 border border-black/15 px-0" aria-label={t("increase")} onClick={() => cart.setQty(i.productId, i.qty + 1)}>+</button>
                    <button type="button" className="ml-auto text-xs text-ink/70 underline" onClick={() => cart.remove(i.productId)}>{t("remove")}</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {Totals}
          {profile ? (
            <button type="button" className="btn-primary w-full" onClick={() => setStep("delivery")}>{t("order")}</button>
          ) : (
            <Link href={{ pathname: "/connexion", query: { next: "/panier" } }} className="btn-primary w-full">{t("loginToOrder")}</Link>
          )}
        </section>
      )}

      {step === "delivery" && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (deliveryValid) setStep("payment"); }}>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            {(["livraison", "retrait"] as Mode[]).map((m) => (
              <label key={m} className={`card flex cursor-pointer items-start gap-2 p-3 ${mode === m ? "ring-2 ring-primary" : ""}`}>
                <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="mt-1 accent-[var(--brand-primary)]" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{m === "livraison" ? t("delivery") : t("pickup")}</span>
                  <span className="block text-xs text-ink/70">{m === "livraison" ? t("deliveryHint") : t("pickupHint")}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {mode === "livraison" ? (
            <>
              <label className="block space-y-1">
                <span className="text-sm font-medium">{t("city")}</span>
                <select name="city" className="input" value={city} onChange={(e) => { setCity(e.target.value); setQuarterKey(""); }} required>
                  <option value="">{t("chooseCity")}</option>
                  {deliveryCities.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              {city && (
                <label className="block space-y-1">
                  <span className="text-sm font-medium">{t("quarter")}</span>
                  <select name="quarter" className="input" value={quarterKey} onChange={(e) => setQuarterKey(e.target.value)} required>
                    <option value="">{t("chooseQuarter")}</option>
                    {data.zones.filter((z) => z.city === city).flatMap((z) =>
                      z.quarters.map((q) => <option key={`${z.id}|${q}`} value={`${z.id}|${q}`}>{q} — {t("fee", { fee: formatFcfa(z.feeFcfa) })}</option>),
                    )}
                  </select>
                </label>
              )}
              {zone?.method === "agence" && <p className="rounded-xl bg-accent/10 p-3 text-sm">{t("agencyNote")}</p>}
              <label className="block space-y-1">
                <span className="text-sm font-medium">{t("address")}</span>
                <textarea name="address" className="input min-h-20 py-2" placeholder={t("addressPlaceholder")} value={address} onChange={(e) => setAddress(e.target.value)} required />
              </label>
            </>
          ) : (
            <>
              <label className="block space-y-1">
                <span className="text-sm font-medium">{t("city")}</span>
                <select name="pickupCity" className="input" value={city} onChange={(e) => { setCity(e.target.value); setPickupId(""); }} required>
                  <option value="">{t("chooseCity")}</option>
                  {pickupCities.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              {city && (
                <label className="block space-y-1">
                  <span className="text-sm font-medium">{t("pickupPoint")}</span>
                  <select name="pickupPoint" className="input" value={pickupId} onChange={(e) => setPickupId(e.target.value)} required>
                    <option value="">{t("choosePickup")}</option>
                    {data.pickups.filter((p) => p.city === city).map((p) => <option key={p.id} value={p.id}>{p.name}{p.address ? ` — ${p.address}` : ""}</option>)}
                  </select>
                </label>
              )}
            </>
          )}

          <label className="block space-y-1">
            <span className="text-sm font-medium">{t("name")}</span>
            <input name="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">{t("phone")}</span>
            <input name="contactPhone" type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
          </label>
          {short.length > 0 && boutiqueId && (
            <div role="alert" className="space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" data-testid="stock-short">
              <p className="font-semibold">{t("shortTitle", { shop: data.boutiques[boutiqueId] ?? "" })}</p>
              <ul className="list-disc space-y-0.5 pl-5">
                {short.map((i) => {
                  const left = data.stock[`${i.productId}|${boutiqueId}`] ?? 0;
                  const other = otherShop(i.productId, i.qty);
                  return (
                    <li key={i.productId}>
                      {left > 0 ? t("shortSome", { name: i.name, n: left }) : t("shortNone", { name: i.name })}
                      {other && <> {t("shortElsewhere", { shop: data.boutiques[other] })}</>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {Totals}
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setStep("cart")}>{t("back")}</button>
            <button className="btn-primary flex-1" disabled={!deliveryValid}>{t("continue")}</button>
          </div>
        </form>
      )}

      {step === "payment" && (
        <form className="space-y-3" onSubmit={submit}>
          <h2 className="font-semibold">{tp("confirmTitle")}</h2>
          {Totals}
          <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm" role="note">
            <p className="font-semibold">{t("noRefundTitle")}</p>
            <p>{t("noRefund")}</p>
          </div>
          <p className="text-sm text-ink/70" data-testid="confirm-hint">{tp("confirmHint")}</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-outline flex-1" onClick={() => setStep("delivery")}>{t("back")}</button>
            <button className="btn-primary flex-1" disabled={busy} data-testid="confirm-order">{busy ? t("placing") : tp("confirm")}</button>
          </div>
        </form>
      )}
    </div>
  );
}
