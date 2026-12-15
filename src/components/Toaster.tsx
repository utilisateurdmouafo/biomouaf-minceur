"use client";
import { useEffect, useState } from "react";

/** Affiche les confirmations envoyées par toast(), une à la fois, pendant 2 secondes. */
export function Toaster() {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      clearTimeout(timer);
      setMsg({ text: (e as CustomEvent<string>).detail, id: Date.now() });
      timer = setTimeout(() => setMsg(null), 2000);
    };
    addEventListener("app:toast", on);
    return () => { removeEventListener("app:toast", on); clearTimeout(timer); };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      {msg && (
        <p key={msg.id} role="status" data-testid="toast" className="toast-pop rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {msg.text}
        </p>
      )}
    </div>
  );
}
