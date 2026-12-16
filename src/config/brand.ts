/**
 * Tout ce qui est propre à l'entreprise vit ici (avec messages/*.json et la base).
 * Pour dupliquer le site pour une autre entreprise, voir DUPLIQUER.md.
 */
export const brand = {
  name: "Biomouaf Solution",
  shortName: "Biomouaf",
  domain: "biomouafsolution.com",
  logo: "/brand/logo-256.webp",
  icons: { png192: "/brand/icon-192.png", png512: "/brand/icon-512.png", apple: "/brand/apple-icon.png" },
  colors: {
    // Accordées au logo : vert foncé, orange, vert feuille (orange assombri juste assez pour un texte blanc lisible)
    primary: "#0a7a2a", // vert du logo
    primaryDark: "#065a1e",
    leaf: "#88b808", // feuille du logo, décoratif
    accent: "#b85500", // orange du logo
    background: "#fbfaf5",
    text: "#1f2a1a",
  },
  /** Raison sociale exacte (exigée par Meta pour la vérification de l'entreprise) */
  legal: { name: "BIOMOUAF SOLUTION", form: "Entreprise individuelle", rccm: "RC/YAO/2022/A/311", city: "Yaoundé, Cameroun", phone: "+237694253717" },
  contact: {
    address: "Odza, entrée Koweït, en face de l'hôtel Le Flamboyant, Yaoundé · Bonamoussadi, à côté de l'hôtel St James, Douala",
    /** Une ligne par boutique (pied de page) */
    shops: [
      { city: "Yaoundé", label: "Odza, entrée Koweït, en face de l'hôtel Le Flamboyant", phone: "+237674132043" },
      { city: "Douala", label: "Bonamoussadi, à côté de l'hôtel St James", phone: "+237673791234" },
    ],
    phone: "+237674132043",
    email: "contact@biomouafsolution.com",
    facebook: "https://www.facebook.com/people/Biomouaf-Solution/61596337195611/",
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
