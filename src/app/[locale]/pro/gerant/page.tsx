import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

/** Accueil du gérant : la liste des produits. */
export default async function GerantHome() {
  redirect({ href: "/pro/gerant/produits", locale: await getLocale() });
}
