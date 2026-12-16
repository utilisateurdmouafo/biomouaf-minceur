import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getMessages } from "@/features/messages/queries";
import { Thread } from "@/features/messages/Thread";
import { Examples } from "@/features/exemples/Examples";

export default async function ClientMessages({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireRole(["client", "gerant"], "/compte/messages");
  const messages = await getMessages(profile.id);
  const t = await getTranslations("account");
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold text-primary">{t("messages")}</h1>
      {messages.length === 0 && <Examples kind="messages" fallback={null} />}
      <Thread clientId={profile.id} me={profile.id} messages={messages} />
    </div>
  );
}
