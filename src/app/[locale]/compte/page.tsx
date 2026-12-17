import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { formatFcfa } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/features/auth/actions";
import { getMyOrders } from "@/features/commandes/queries";
import { getAssessments, getWeights } from "@/features/poids/queries";
import { WeightSection } from "@/features/poids/WeightSection";
import { ClientAppointments, type ClientAppointment } from "@/features/rdv/ClientAppointments";
import { ClientQuotes } from "@/features/devis/ClientQuotes";
import { getQuoteRequests, toClientQuote } from "@/features/devis/queries";
import { Examples } from "@/features/exemples/Examples";

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client", "gerant"], "/compte");
  const supabase = await createClient();
  const [orders, weights, assessments, { data: appts }, { count: unread }, quoteRows] = await Promise.all([
    getMyOrders(),
    getWeights(profile.id),
    getAssessments(profile.id),
    supabase.from("appointments").select("id, type, mode, starts_at, status, visio_link, visio_channel, payment_status, refund_status, refund_fcfa, boutiques(name)")
      .eq("client_id", profile.id).order("starts_at", { ascending: false }).limit(20),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("client_id", profile.id).neq("sender_id", profile.id).is("read_at", null),
    getQuoteRequests({ clientId: profile.id }),
  ]);
  const t = await getTranslations("account");
  const to = await getTranslations("orders");
  const tn = await getTranslations("nav");
  const ta = await getTranslations("assess");
  const tq = await getTranslations("quotes");
  const format = await getFormatter();
  const appointments = ((appts ?? []) as unknown as (Omit<ClientAppointment, "boutique"> & { boutiques: { name: string } | null })[])
    .map((a) => ({ ...a, boutique: a.boutiques?.name ?? "" }));

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="page-title">{t("hello", { name: profile.full_name || profile.phone || "" })}</h1>
        <form action={logout}><button className="text-xs text-ink/70 underline">{tn("logout")}</button></form>
      </div>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t("appointments")}</h2>
          <Link href="/rendez-vous" className="btn-outline min-h-9 px-3 text-xs">{t("book")}</Link>
        </div>
        {appointments.length === 0 ? <Examples kind="clientAppointments" fallback={<ClientAppointments list={appointments} />} /> : <ClientAppointments list={appointments} />}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">{t("weight")}</h2>
        <div className="card p-3"><WeightSection clientId={profile.id} points={weights} /></div>
        {weights.length === 0 && <Examples kind="weight" fallback={null} />}
      </section>

      <section className="space-y-2">
        <Link href="/compte/messages" className="card card-lift press flex items-center justify-between gap-2 p-3 text-sm font-semibold" data-testid="messages-link">
          <span>{t("messages")}</span>
          {!!unread && <span className="rounded-full bg-accent px-2 text-xs text-white">{unread}</span>}
        </Link>
      </section>

      <section id="commandes" className="scroll-mt-28 space-y-2">
        <h2 className="font-semibold">{t("orders")}</h2>
        {orders.length === 0 ? <Examples kind="clientOrders" fallback={<p className="text-sm text-ink/70">{to("none")}</p>} /> : (
          <ul className="space-y-1.5">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/compte/commandes/${o.id}`} className="card card-lift press flex items-center justify-between gap-2 p-3 text-sm" data-testid="my-order">
                  <span className="min-w-0">
                    <span className="block font-medium">{to("title", { number: o.number })}</span>
                    <span className="block text-xs text-ink/70">{to(`status.${o.status}`)} · {format.dateTime(new Date(o.created_at), { dateStyle: "short" })}</span>
                  </span>
                  <span className="shrink-0 font-bold text-accent">{formatFcfa(o.total_fcfa)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="devis" className="scroll-mt-28 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t("quotes")}</h2>
          <Link href="/devis" className="btn-outline min-h-9 px-3 text-xs">{tq("title")}</Link>
        </div>
        <ClientQuotes list={quoteRows.map(toClientQuote)} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">{t("assessments")}</h2>
        {assessments.length === 0 ? <p className="text-sm text-ink/70">{ta("none")}</p> : (
          <ul className="space-y-1.5">
            {assessments.map((a) => (
              <li key={a.id} className="card space-y-1 p-3 text-sm">
                <p className="text-xs text-ink/70">{format.dateTime(new Date(a.created_at), { dateStyle: "medium" })}</p>
                <p className="whitespace-pre-line">{a.notes}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
