import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

const nextConfig: NextConfig = {
  // photos produits envoyées par le gérant (préparées ensuite en WebP 1200 px)
  experimental: {
    // Les pages déjà ouvertes (ou préchargées) s'affichent tout de suite pendant 1 min ;
    // chaque enregistrement (revalidatePath) vide ce cache, donc on ne voit jamais d'ancienne donnée après une action.
    staleTimes: { dynamic: 60, static: 300 },
    serverActions: {
      bodySizeLimit: "12mb",
      // formulaires envoyés depuis le domaine public, relayé par Cloudflare jusqu'à Render
      allowedOrigins: (process.env.PUBLIC_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean),
    },
  },
  images: {
    // Les photos sont déjà préparées en WebP 1200 px : le serveur gratuit (512 Mo) n'a pas à les recalculer.
    unoptimized: true,
    remotePatterns: supabaseHost
      ? [{ protocol: supabaseHost.protocol.replace(":", "") as "http" | "https", hostname: supabaseHost.hostname, port: supabaseHost.port, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
