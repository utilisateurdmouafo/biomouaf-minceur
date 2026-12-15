import { brand } from "@/config/brand";

/** Date du jour (AAAA-MM-JJ) dans le fuseau de l'entreprise, décalée de `offset` jours. */
export function localDay(offset = 0, now = new Date()): string {
  const d = new Date(now.getTime() + offset * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: brand.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
