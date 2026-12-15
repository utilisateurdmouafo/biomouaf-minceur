import type { Locale } from "@/config/brand";
import { getAnnouncement } from "@/features/catalogue/queries";

/** Bandeau fin tout en haut, une phrase choisie par le gérant (Réglages). Rien si la phrase est vide. */
export async function AnnouncementBar({ locale }: { locale: string }) {
  const text = await getAnnouncement(locale as Locale);
  if (!text) return null;
  return (
    <div className="bg-primary px-3 py-1.5 text-center text-xs font-medium leading-snug text-white" data-testid="announcement">
      {text}
    </div>
  );
}
