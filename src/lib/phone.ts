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

/** Indicatifs proposés à la connexion (Cameroun par défaut). Connexion seulement : livraison et paiement restent au Cameroun. */
export const LOGIN_COUNTRIES = [
  { code: "237", fr: "Cameroun", en: "Cameroon" },
  { code: "241", fr: "Gabon", en: "Gabon" },
  { code: "242", fr: "Congo", en: "Congo" },
  { code: "235", fr: "Tchad", en: "Chad" },
  { code: "236", fr: "Centrafrique", en: "Central African Rep." },
  { code: "240", fr: "Guinée équatoriale", en: "Equatorial Guinea" },
  { code: "234", fr: "Nigeria", en: "Nigeria" },
  { code: "225", fr: "Côte d'Ivoire", en: "Côte d'Ivoire" },
  { code: "221", fr: "Sénégal", en: "Senegal" },
  { code: "33", fr: "France", en: "France" },
  { code: "32", fr: "Belgique", en: "Belgium" },
  { code: "41", fr: "Suisse", en: "Switzerland" },
  { code: "49", fr: "Allemagne", en: "Germany" },
  { code: "44", fr: "Royaume-Uni", en: "United Kingdom" },
  { code: "39", fr: "Italie", en: "Italy" },
  { code: "34", fr: "Espagne", en: "Spain" },
  { code: "1", fr: "Canada / États-Unis", en: "Canada / USA" },
] as const;

/**
 * Numéro de connexion (WhatsApp) : Cameroun par défaut avec les règles strictes ; autre pays choisi, ou numéro
 * écrit avec + / 00 : format international simple (8 à 15 chiffres au total, le 0 national est retiré).
 */
export function normalizeLoginPhone(input: string, country: string = dialCode): string | null {
  const raw = input.replace(/[\s.\-()]/g, "");
  const cm = normalizePhone(raw);
  if (cm) return cm;
  let digits: string;
  if (raw.startsWith("+")) digits = raw.slice(1);
  else if (raw.startsWith("00")) digits = raw.slice(2);
  else if (country === dialCode) return null;
  else digits = country + raw.replace(/^0+/, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  if (digits.startsWith(dialCode)) return null; // numéro camerounais mal formé : règles strictes
  return `+${digits}`;
}

/** Affichage d'un numéro de connexion : format camerounais, sinon +indicatif tel quel. */
export function formatLoginPhone(e164: string): string {
  return e164.startsWith(`+${dialCode}`) ? formatPhone(e164) : e164;
}
