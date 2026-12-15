"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { localDay } from "@/lib/dates";
import { addAvailability, deleteAvailability } from "./actions";

/** Heure locale de l'entreprise → ISO avec décalage. Douala n'a pas d'heure d'été : +01:00. */
const OFFSET = "+01:00";

export function AvailabilityForm() {
  const t = useTranslations("pro.diet");
  const router = useRouter();
  const [date, setDate] = useState(localDay(1));
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("12:00");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="card grid grid-cols-2 gap-2 p-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await addAvailability(`${date}T${from}:00${OFFSET}`, `${date}T${to}:00${OFFSET}`);
        setError(r.ok ? null : r.message);
        router.refresh();
      });
    }}>
      <label className="col-span-2 space-y-1 text-sm font-medium text-ink/80"><span>{t("date")}</span>
        <input type="date" name="date" className="input" value={date} min={localDay(0)} onChange={(e) => setDate(e.target.value)} required /></label>
      <label className="min-w-0 space-y-1 text-sm font-medium text-ink/80"><span>{t("from")}</span>
        <input type="time" name="from" step={1800} className="input px-2" value={from} onChange={(e) => setFrom(e.target.value)} required /></label>
      <label className="min-w-0 space-y-1 text-sm font-medium text-ink/80"><span>{t("to")}</span>
        <input type="time" name="to" step={1800} className="input px-2" value={to} onChange={(e) => setTo(e.target.value)} required /></label>
      <button className="btn-primary col-span-2" disabled={pending}>{t("add")}</button>
      {error && <p role="alert" className="col-span-2 text-sm text-red-700">{error}</p>}
    </form>
  );
}

export function DeleteAvailability({ id }: { id: string }) {
  const t = useTranslations("pro.diet");
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button className="text-xs text-red-700 underline" disabled={pending} onClick={() => start(async () => { await deleteAvailability(id); router.refresh(); })}>{t("delete")}</button>;
}
