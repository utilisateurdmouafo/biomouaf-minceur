import { NextResponse, type NextRequest } from "next/server";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { createTranslator } from "next-intl";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { sendWhatsApp } from "@/lib/whatsapp";
import { notificationText } from "@/features/notifications/text";
import { flushPush } from "@/lib/push";
import fr from "../../../../../messages/fr.json";

/**
 * Envoie par WhatsApp les notifications pas encore envoyées (moins de 24 h).
 * Appelé toutes les 5 minutes par pg_cron (ou à la main) avec l'en-tête Authorization: Bearer CRON_SECRET.
 * Sans WHATSAPP_TOKEN, les notifications sont marquées « ignore » et restent sur le site.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  }
  if (!serviceKey) return NextResponse.json({ error: "SUPABASE_SECRET_KEY manquante" }, { status: 500 });
  await flushPush(); // secours : alertes téléphone pas encore parties

  const db = createAdmin(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data, error } = await db
    .from("notifications")
    .select("id, kind, payload, profiles!inner(phone, role)")
    .is("wa_status", null)
    .gte("created_at", since)
    .order("created_at")
    .limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const t = createTranslator({ locale: "fr", messages: fr });
  const counts: Record<string, number> = {};
  for (const n of data ?? []) {
    const profile = n.profiles as unknown as { phone: string | null; role: string };
    let status: string;
    if (!profile.phone) status = "sans_numero";
    else {
      const { text } = notificationText(n, t as never, "fr", profile.role);
      status = await sendWhatsApp(profile.phone, text);
    }
    counts[status] = (counts[status] ?? 0) + 1;
    await db.from("notifications").update({ wa_status: status, wa_sent_at: status === "envoye" ? new Date().toISOString() : null }).eq("id", n.id);
  }
  return NextResponse.json({ traitees: data?.length ?? 0, ...counts });
}
