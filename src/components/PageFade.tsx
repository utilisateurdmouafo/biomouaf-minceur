"use client";
import { usePathname } from "next/navigation";

/** Chaque nouvelle page apparaît en douceur, partout sur le site (pas seulement au premier chargement). */
export function PageFade({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <div key={pathname} className="fade-in" data-testid="page-fade">{children}</div>;
}
