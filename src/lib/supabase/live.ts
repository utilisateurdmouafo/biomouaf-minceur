"use client";
import { useEffect, useRef } from "react";
import { createClient } from "./browser";

/**
 * Écoute en temps réel les nouvelles lignes d'une table (Supabase Realtime, RLS appliquée).
 * `onInsert` est appelé dès qu'une ligne arrive. Si le lien coupe, rien ne casse : la vérification périodique prend le relais.
 */
export function useLiveInserts(table: "notifications" | "messages", filter: string | null, onInsert: () => void) {
  const cb = useRef(onInsert);
  cb.current = onInsert;
  useEffect(() => {
    if (!filter) return;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopped = false;
    (async () => {
      await supabase.auth.getSession(); // charge la session (cookie) pour que le temps réel respecte les droits
      await supabase.realtime.setAuth();
      if (stopped) return;
      channel = supabase
        .channel(`live-${table}-${filter}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, () => cb.current())
        .subscribe((status) => {
          if (typeof document !== "undefined") document.documentElement.dataset[`live${table[0].toUpperCase()}${table.slice(1)}`] = status;
        });
    })();
    return () => { stopped = true; if (channel) supabase.removeChannel(channel); };
  }, [table, filter]);
}
