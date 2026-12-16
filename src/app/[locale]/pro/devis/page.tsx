import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { formatFcfa } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { getQuoteRequests } from "@/features/devis/queries";
import { QuoteResponseForm } from "@/features/devis/QuoteResponseForm";
import { Examples } from "@/features/exemples/Examples";

const FILTERS = { a_traiter: ["nouvelle"], envoyes: ["devis_envoye"], termines: ["acceptee", "refusee"] } as const;
type Filter = keyof typeof FILTERS;

export default async function ProQuotes({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ f?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["dieteticienne_principale", "gerant"], "/pro/devis");
  const { f } = await searchParams;
  const filter: Filter = f && f in FILTERS ? (f as Filter) : "a_traiter";
  const supabase = await createClient();
  const rows = await getQuoteRequests({ statuses: [...FILTERS[filter]] });
  const [{ data: boutiques }, { data: contacts }] = await Promise.all([
    supabase.from("boutiques").select("id, name").order("name"),
    rows.length ? supabase.rpc("staff_client_contacts", { p_ids: [...new Set(rows.map((r) => r.client_id))] }) : Promise.resolve({ data: [] }),
  ]);
  const byId = new Map(((contacts ?? []) as { id: string; full_name: string; phone: string }[]).map((c) => [c.id, c]));
  const t = await getTranslations("quotes");
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("proTitle")}</h1>
      <div className="grid grid-cols-3 gap-1.5">
        {(Object.keys(FILTERS) as Filter[]).map((k) => (
          <Link key={k} href={{ pathname: "/pro/devis", query: { f: k } }}
            className={`btn min-h-9 px-2 text-xs ${k === filter ? "bg-primary text-white" : "bg-white ring-1 ring-black/10"}`}>{t(`filters.${k}`)}</Link>
        ))}
      </div>
      {rows.length === 0 ? <Examples kind="quoteRequests" fallback={<p className="text-sm text-ink/70">{t("proNone")}</p>} /> : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const c = byId.get(r.client_id);
            return (
              <li key={r.id} className="card space-y-2 p-3 text-sm" data-testid="quote-request">
                <p className="font-semibold">{t("request", { number: r.number })} · {t(r.kind)}</p>
                <p className="text-xs text-ink/70">{format.dateTime(new Date(r.created_at), { dateStyle: "medium" })} · {t(`status.${r.status}`)}</p>
                <p>{t("client")} : {c?.full_name || c?.phone} {c?.phone && <a className="underline" href={`tel:${c.phone}`}>{c.phone}</a>}</p>
                <p className="whitespace-pre-line rounded-xl bg-black/5 p-2">{r.details}</p>
                {r.quotes && <p className="font-bold text-accent">{t("amount", { amount: formatFcfa(r.quotes.amount_fcfa) })}</p>}
                {(r.status === "nouvelle" || r.status === "devis_envoye") && (
                  <QuoteResponseForm requestId={r.id} boutiques={boutiques ?? []}
                    initial={r.quotes ? { amount: r.quotes.amount_fcfa, content: r.quotes.content, boutiqueId: r.quotes.boutique_id } : null} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
