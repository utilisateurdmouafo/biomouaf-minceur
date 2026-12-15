"use client";
import { useEffect } from "react";
import { markAllRead } from "./actions";

/** Marque les notifications comme lues une fois la page affichée (pas au préchargement d'un lien). */
export function MarkRead({ unread }: { unread: number }) {
  useEffect(() => {
    if (unread > 0) void markAllRead();
  }, [unread]);
  return null;
}
