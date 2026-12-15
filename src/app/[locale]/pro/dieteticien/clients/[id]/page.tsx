import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAssessments, getWeights } from "@/features/poids/queries";
import { WeightSection } from "@/features/poids/WeightSection";
import { AssessmentForm } from "@/features/poids/AssessmentForm";
import { getMessages } from "@/features/messages/queries";
import { Thread } from "@/features/messages/Thread";

export default async function DietClient({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["dieteticien", "dieteticienne_principale", "gerant"], `/pro/dieteticien/clients/${id}`);
  const supabase = await createClient();
  const { data: contacts } = await supabase.rpc("staff_client_contacts", { p_ids: [id] });
  const client = (contacts as { id: string; full_name: string; phone: string }[] | null)?.[0];
  if (!client) notFound();
  const canWrite = profile.role !== "gerant";
  const [weights, assessments, messages] = await Promise.all([getWeights(id), getAssessments(id), canWrite ? getMessages(id) : Promise.resolve([])]);
  const tw = await getTranslations("weight");
  const ta = await getTranslations("assess");
  const tc = await getTranslations("chat");
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-primary">{client.full_name || client.phone}</h1>
        <a className="text-sm underline" href={`tel:${client.phone}`}>{client.phone}</a>
      </div>
      <section className="space-y-2">
        <h2 className="font-semibold">{tw("title")}</h2>
        <div className="card p-3">{canWrite ? <WeightSection clientId={id} points={weights} /> : <p className="text-sm">{weights.length}</p>}</div>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">{ta("title")}</h2>
        {canWrite && <AssessmentForm clientId={id} />}
        {assessments.length === 0 ? <p className="text-sm text-ink/70">{ta("none")}</p> : (
          <ul className="space-y-1.5">
            {assessments.map((a) => (
              <li key={a.id} className="card space-y-1 p-3 text-sm" data-testid="assessment">
                <p className="text-xs text-ink/70">{format.dateTime(new Date(a.created_at), { dateStyle: "medium" })}</p>
                <p className="whitespace-pre-line">{a.notes}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      {canWrite && (
        <section className="space-y-2">
          <h2 className="font-semibold">{tc("title")}</h2>
          <Thread clientId={id} me={profile.id} messages={messages} />
        </section>
      )}
    </div>
  );
}
