import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { InviteForm, InviteRow, MemberRow } from "@/features/equipe/TeamForms";

export default async function TeamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireRole(["gerant"], "/pro/gerant/equipe");
  const t = await getTranslations("pro.team");
  const supabase = await createClient();
  const [{ data: members }, { data: invites }, { data: boutiques }] = await Promise.all([
    supabase.rpc("list_staff"),
    supabase.from("staff_invites").select("email, role, created_at").order("created_at"),
    supabase.from("boutiques").select("id, name").order("name"),
  ]);
  const memberEmails = new Set((members ?? []).map((m: { email: string | null }) => m.email));
  const pending = (invites ?? []).filter((i) => !memberEmails.has(i.email));
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-primary">{t("title")}</h1>
      <InviteForm boutiques={boutiques ?? []} />
      {pending.length > 0 && (
        <section className="card space-y-2 p-4">
          <h2 className="font-semibold">{t("pendingTitle")}</h2>
          <p className="text-xs text-ink/70">{t("pendingHelp")}</p>
          <ul className="divide-y divide-black/5">
            {pending.map((i) => <InviteRow key={i.email} email={i.email} roleLabel={t(`roles.${i.role}` as "roles.gerant")} />)}
          </ul>
        </section>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">{t("membersTitle")}</h2>
        <ul className="space-y-2">
          {(members ?? []).map((m: Parameters<typeof MemberRow>[0]["member"]) => <MemberRow key={m.id} member={m} boutiques={boutiques ?? []} />)}
        </ul>
      </section>
    </div>
  );
}
