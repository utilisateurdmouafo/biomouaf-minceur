export const ROLES = ["client", "dieteticien", "dieteticienne_principale", "boutique", "livreur", "gerant"] as const;
export type Role = (typeof ROLES)[number];

export type Profile = {
  id: string;
  phone: string | null;
  full_name: string;
  role: Role;
  boutique_id: string | null;
  available: boolean;
};

/** Page d'accueil de l'espace de chaque rôle */
export function homeForRole(role: Role): string {
  switch (role) {
    case "client":
      return "/compte";
    case "dieteticien":
    case "dieteticienne_principale":
      return "/pro/dieteticien";
    case "boutique":
      return "/pro/boutique";
    case "livreur":
      return "/pro/livreur";
    case "gerant":
      return "/pro/gerant";
  }
}
