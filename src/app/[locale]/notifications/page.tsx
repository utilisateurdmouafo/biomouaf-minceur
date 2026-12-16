import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { brand } from "@/config/brand";
import { requireRole } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { notificationText } from "@/features/notifications/text";
import { MarkRead } from "@/features/notifications/MarkRead";
import { Examples } from "@/features/exemples/Examples";

export async function generateMetadata() {
  const t = await getTranslations("notifications");
  return { title: t("title") };
}

export default async function NotificationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole([...ROLES], "/notifications");
  const t = await getTranslations();
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, payload, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = data ?? [];
  const unread = rows.filter((r) => !r.read_at).length;
  const when = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: brand.timezone });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MarkRead unread={unread} />
      <h1 className="text-xl font-bold text-primary">{t("notifications.title")}</h1>
      {rows.length === 0 ? (
        <Examples kind="notifications" fallback={<p className="text-sm text-ink/70">{t("notifications.none")}</p>} />
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const { text, href } = notificationText(r, t as never, locale, profile.role);
            return (
              <li key={r.id} data-testid="notification">
                <Link href={href} className={`card block space-y-1 p-4 ${r.read_at ? "" : "ring-2 ring-accent/40"}`}>
                  <p className="text-sm break-words">{text}</p>
                  <p className="text-xs text-ink/70">{when.format(new Date(r.created_at))}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
