import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.shortName,
    start_url: "/",
    display: "standalone",
    background_color: brand.colors.background,
    theme_color: brand.colors.primary,
    icons: [
      { src: brand.icons.png192, sizes: "192x192", type: "image/png" },
      { src: brand.icons.png512, sizes: "512x512", type: "image/png" },
    ],
  };
}
