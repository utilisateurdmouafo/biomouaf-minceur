import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

/** Cloche de l'en-tête avec le nombre de notifications non lues. */
export async function NotificationBell() {
  const t = await getTranslations("notifications");
  const supabase = await createClient();
  const { data } = await supabase.rpc("unread_notifications_count");
  const count = typeof data === "number" ? data : 0;
  return (
    <Link href="/notifications" className="relative inline-flex size-10 items-center justify-center rounded-full hover:bg-black/5" aria-label={t("bell", { count })} data-testid="bell">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-white" data-testid="bell-count">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
