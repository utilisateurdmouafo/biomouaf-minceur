import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ClientQuote } from "./ClientQuotes";

type Row = {
  id: string; number: number; kind: "programme" | "gros"; details: string; status: ClientQuote["status"]; client_id: string; created_at: string;
  quotes: { id: string; amount_fcfa: number; content: string; order_id: string | null; status: string; boutique_id: string; boutiques: { orange_money_number: string | null; mtn_money_number: string | null } | null } | null;
};

export async function getQuoteRequests(filter: { clientId?: string; statuses?: string[] } = {}) {
  const supabase = await createClient();
  let q = supabase.from("quote_requests")
    .select("id, number, kind, details, status, client_id, created_at, quotes(id, amount_fcfa, content, order_id, status, boutique_id, boutiques(orange_money_number, mtn_money_number))")
    .order("created_at", { ascending: false }).limit(200);
  if (filter.clientId) q = q.eq("client_id", filter.clientId);
  if (filter.statuses) q = q.in("status", filter.statuses);
  const { data } = await q;
  return (data ?? []) as unknown as Row[];
}

export function toClientQuote(r: Row): ClientQuote {
  return {
    id: r.id, number: r.number, kind: r.kind, details: r.details, status: r.status,
    quote: r.quotes ? { id: r.quotes.id, amount_fcfa: r.quotes.amount_fcfa, content: r.quotes.content, order_id: r.quotes.order_id, status: r.quotes.status,
      pay: { orange: r.quotes.boutiques?.orange_money_number ?? null, mtn: r.quotes.boutiques?.mtn_money_number ?? null } } : null,
  };
}
