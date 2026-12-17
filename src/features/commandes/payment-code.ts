/**
 * Codes de transaction Mobile Money (Cameroun).
 * Orange Money : ex. « PP241217.0930.A12345 » (2 lettres, date, heure, référence).
 * MTN MoMo : un identifiant de transaction en chiffres, ex. « 9876543210 ».
 */
export type Operator = "orange" | "mtn";

const ORANGE = /\b([A-Z]{2}\d{6}\.\d{4}\.[A-Z0-9]{4,8})\b/i;
const MTN_AFTER_LABEL = /(?:transaction|trans\.?|txn|id|r[ée]f[ée]rence|ref)\D{0,25}?(\d{8,13})\b/i;
const DIGITS = /\b\d{8,13}\b/g;

/** Retrouve le code dans un SMS collé (ou rend le texte nettoyé si c'est déjà le code). */
export function extractPaymentCode(text: string, operator: Operator): string {
  const raw = text.trim();
  if (!raw) return "";
  const orange = raw.match(ORANGE);
  if (operator === "orange" && orange) return orange[1].toUpperCase();
  if (operator === "mtn") {
    const labelled = raw.match(MTN_AFTER_LABEL);
    if (labelled) return labelled[1];
    // sinon le plus long nombre qui n'est pas un numéro de téléphone (6xx xx xx xx / 237…)
    const nums = (raw.match(DIGITS) ?? []).filter((n) => !/^(237)?6\d{8}$/.test(n)).sort((a, b) => b.length - a.length);
    if (nums[0]) return nums[0];
  }
  if (orange) return orange[1].toUpperCase();
  // texte court tapé à la main : on le garde tel quel (sans espaces)
  return raw.length <= 40 ? raw.replace(/\s+/g, "").toUpperCase() : "";
}

/** Le code a-t-il la forme attendue pour cet opérateur ? (simple avertissement, la boutique vérifie de toute façon) */
export function looksLikePaymentCode(code: string, operator: Operator): boolean {
  const c = code.trim();
  return operator === "orange" ? /^[A-Z]{2}\d{6}\.\d{4}\.[A-Z0-9]{4,8}$/i.test(c) : /^\d{8,13}$/.test(c);
}

/** Code USSD qui ouvre le menu de l'opérateur sur le téléphone. */
export const USSD_MENU: Record<Operator, { code: string; href: string }> = {
  orange: { code: "#150#", href: "tel:%23150%23" },
  mtn: { code: "*126#", href: "tel:*126%23" },
};
