import { brand } from "@/config/brand";

const NBSP = " ";

/** 12500 → « 12 500 FCFA », avec espaces insécables pour ne jamais couper le prix. */
export function formatFcfa(amount: number): string {
  const n = Math.round(amount);
  const digits = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${n < 0 ? "-" : ""}${digits}${NBSP}${brand.currency.label}`;
}
