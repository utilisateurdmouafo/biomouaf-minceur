import { defineRouting } from "next-intl/routing";
import { brand } from "@/config/brand";

export const routing = defineRouting({
  locales: brand.locales,
  defaultLocale: brand.defaultLocale,
  localePrefix: "as-needed",
  // Français par défaut, quelle que soit la langue du téléphone ; l'anglais via le bouton
  localeDetection: false,
});
