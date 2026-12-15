/**
 * Tout ce qui est propre à l'entreprise vit ici (avec messages/*.json et la base).
 * Pour dupliquer le site pour une autre entreprise, voir DUPLIQUER.md.
 */
export const brand = {
  name: "Biomouaf Minceur",
  shortName: "Biomouaf",
  domain: "biomouafminceur.com",
  logo: "/brand/logo-256.webp",
  icons: { png192: "/brand/icon-192.png", png512: "/brand/icon-512.png", apple: "/brand/apple-icon.png" },
  colors: {
    // Accordées au logo : vert foncé, vert feuille, orange (assombris juste assez pour un texte blanc lisible)
    primary: "#467a0c", // vert feuille
    primaryDark: "#2f540a", // vert foncé
    leaf: "#54900c", // vert feuille du logo, décoratif
    accent: "#c4501a", // orange du logo
    background: "#fbfaf5",
    text: "#1f2a1a",
  },
  contact: {
    address: "Odza, entrée Koweït, en face de l'hôtel Le Flamboyant, Yaoundé",
    phone: "+237674132043",
    email: "biomouafm@gmail.com",
    facebook: "https://www.facebook.com/Biomouaf/",
  },
  country: {
    code: "CM",
    dialCode: "237",
    /** Longueur du numéro national et premiers chiffres admis */
    nationalLength: 9,
    nationalPrefixes: ["6", "2"],
  },
  currency: { code: "XAF", label: "FCFA" },
  timezone: "Africa/Douala",
  locales: ["fr", "en"] as const,
  defaultLocale: "fr" as const,
} as const;

export type Locale = (typeof brand.locales)[number];
