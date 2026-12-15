/** Petite icône par espace (menu et pastilles). Un espace inconnu reçoit une feuille. */
export function SpaceIcon({ slug, size = 18 }: { slug: string; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
  switch (slug) {
    case "sante":
      return <svg {...p}><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 12 5a5.5 5.5 0 0 0-10 3.5c0 2.3 1.5 4 3 5.5l7 7Z" /><path d="M3.2 12H8l1.5-3 3 6 1.5-3h6.8" /></svg>;
    case "beauty":
      return <svg {...p}><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9Z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" /></svg>;
    case "fitness":
      return <svg {...p}><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" /></svg>;
    case "beauty-hair":
      return <svg {...p}><path d="M12 3c-4 0-7 3-7 7v4c0 3 1 5 2 7M12 3c4 0 7 3 7 7v4c0 3-1 5-2 7M9 10c0 4 1 7 3 11M15 10c0 4-1 7-3 11" /></svg>;
    default:
      return <svg {...p}><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" /><path d="M2 21c0-3 1.9-5.4 5.2-6.1 2.4-.5 4.8-1.6 6.8-3.9" /></svg>;
  }
}
