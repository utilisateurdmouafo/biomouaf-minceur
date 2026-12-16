import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Examples } from "@/features/exemples/Examples";

export default async function DietClients({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["dieteticien", "dieteticienne_principale", "gerant"], "/pro/dieteticien/clients");
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_clients");
  const clients = (data ?? []) as { id: string; full_name: string; phone: string; last_appointment: string | null; unread: number }[];
  const t = await getTranslations("clients");
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
      {clients.length === 0 ? <Examples kind="clients" fallback={<p className="text-sm text-ink/70">{t("none")}</p>} /> : (
        <ul className="space-y-1.5">
          {clients.map((c) => (
            <li key={c.id}>
              <Link href={`/pro/dieteticien/clients/${c.id}`} className="card card-lift press flex items-center justify-between gap-2 p-3 text-sm" data-testid="client">
                <span className="min-w-0">
                  <span className="block font-medium">{c.full_name || c.phone}</span>
                  {c.last_appointment && <span className="block text-xs text-ink/70">{t("last", { date: format.dateTime(new Date(c.last_appointment), { dateStyle: "medium" }) })}</span>}
                </span>
                {c.unread > 0 && <span className="shrink-0 rounded-full bg-accent px-2 text-xs text-white">{t("unread", { count: c.unread })}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
