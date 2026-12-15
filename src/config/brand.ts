/**
 * Tout ce qui est propre à l'entreprise vit ici (avec messages/*.json et la base).
 * Pour dupliquer le site pour une autre entreprise, voir DUPLIQUER.md.
 */
export const brand = {
  name: "Biomouaf Minceur",
  shortName: "Biomouaf",
  domain: "biomouafminceur.com",
  logo: "/brand/logo.svg",
  colors: {
    primary: "#3f8f29", // vert feuille
    primaryDark: "#2c6a1c",
    accent: "#c4682a", // brun orangé
    background: "#fbf8f1", // fond clair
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
