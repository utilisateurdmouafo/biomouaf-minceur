import { brand } from "@/config/brand";

const { dialCode, nationalLength, nationalPrefixes } = brand.country;

/** Ramène un numéro saisi librement au format international +<indicatif><numéro>, ou null s'il est invalide. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/[\s.\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === nationalLength) digits = dialCode + digits;
  if (!/^\d+$/.test(digits) || !digits.startsWith(dialCode)) return null;
  const national = digits.slice(dialCode.length);
  if (national.length !== nationalLength) return null;
  if (!nationalPrefixes.some((p) => national.startsWith(p))) return null;
  return `+${digits}`;
}

/** Nom imposé par le plan ; le pays vient de la configuration de marque. */
export const normalizeCmPhone = normalizePhone;

/** Affichage lisible : +237 6 74 13 20 43 */
export function formatPhone(e164: string): string {
  const national = e164.replace(`+${dialCode}`, "");
  return `+${dialCode} ${national.replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5")}`;
}
