import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

/** Accueil du gérant : l'écran Équipe en attendant le tableau de bord (tâche 11). */
export default async function GerantHome() {
  redirect({ href: "/pro/gerant/equipe", locale: await getLocale() });
}
