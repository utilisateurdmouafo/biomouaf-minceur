import { brand } from "@/config/brand";
import { formatFcfa } from "@/lib/money";
import { notificationView, type NotificationRow } from "./view";

/** Traducteur racine de next-intl (getTranslations() ou createTranslator) */
type T = (key: string, values?: Record<string, string | number>) => string;

/** Phrase complète d'une notification dans la langue du traducteur. */
export function notificationText(n: NotificationRow, t: T, locale: string, role?: string): { text: string; href: string } {
  const v = notificationView(n, role);
  const values: Record<string, string | number> = { ...v.values };
  if (typeof values.total === "number") values.total = formatFcfa(values.total);
  if (typeof values.amount === "number") values.amount = formatFcfa(values.amount);
  if (values.status) values.status = t(`orders.status.${values.status}`);
  if (values.paymentStatus) values.paymentStatus = t(`notifications.payment.${values.paymentStatus}`);
  if (values.startsAt) {
    values.startsAt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", {
      weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: brand.timezone,
    }).format(new Date(String(values.startsAt)));
  }
  return { text: t(`notifications.kinds.${v.key}`, values), href: v.href };
}
