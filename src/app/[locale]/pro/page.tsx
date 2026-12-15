import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireRole } from "@/lib/auth";
import { homeForRole } from "@/lib/roles";

export default async function ProHome() {
  const profile = await requireRole(["boutique", "livreur", "dieteticien", "dieteticienne_principale", "gerant"]);
  redirect({ href: homeForRole(profile.role), locale: await getLocale() });
}
