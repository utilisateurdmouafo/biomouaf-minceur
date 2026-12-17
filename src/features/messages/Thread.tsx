"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useLiveInserts } from "@/lib/supabase/live";
import { sendMessage } from "./actions";
import type { Message } from "./queries";

export function Thread({ clientId, me, messages }: { clientId: string; me: string; messages: Message[] }) {
  const t = useTranslations("chat");
  const format = useFormatter();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);
  // Nouveau message : affiché à la seconde (temps réel) ; toutes les 20 s en secours
  useLiveInserts("messages", `client_id=eq.${clientId}`, () => router.refresh());
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => clearInterval(id);
  }, [router]);
  return (
    <div className="space-y-3">
      <div className="card max-h-[60dvh] space-y-2 overflow-y-auto p-3">
        {messages.length === 0 && <p className="text-sm text-ink/70">{t("empty")}</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`} data-testid="message">
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-primary text-white" : "bg-black/5"}`}>
                <p className="whitespace-pre-line">{m.body}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? "text-white/70" : "text-ink/70"}`}>
                  {mine ? t("you") : clientId === me ? t("team") : ""} · {format.dateTime(new Date(m.created_at), { dateStyle: "short", timeStyle: "short" })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!body.trim()) return;
        start(async () => { const r = await sendMessage(clientId, body); if (r.ok) setBody(""); });
      }}>
        <textarea name="body" rows={2} className="input min-h-12 py-2" placeholder={t("placeholder")} aria-label={t("placeholder")} value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="btn-primary shrink-0 self-end" disabled={pending || !body.trim()}>{t("send")}</button>
      </form>
    </div>
  );
}
