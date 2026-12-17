import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.shortName,
    id: "/",
    description: "La solution pour le bien-être de la femme",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: brand.colors.background,
    theme_color: brand.colors.primary,
    icons: [
      { src: brand.icons.png192, sizes: "192x192", type: "image/png" },
      { src: brand.icons.png512, sizes: "512x512", type: "image/png" },
    ],
  };
}
