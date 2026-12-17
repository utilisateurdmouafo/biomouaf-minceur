/** Frais de retrait Mobile Money ajoutés au total (même calcul que public.cashout_fee dans la base). */
export type CashoutFeeSettings = { mode: "pourcent" | "fixe" | "aucun"; percent: number; minFcfa: number; fixedFcfa: number };

export function cashoutFee(amount: number, s: CashoutFeeSettings): number {
  if (s.mode === "fixe") return s.fixedFcfa;
  if (s.mode === "pourcent") return Math.ceil(Math.max(s.minFcfa, (amount * s.percent) / 100) / 50) * 50;
  return 0;
}
