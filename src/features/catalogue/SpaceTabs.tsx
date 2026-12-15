import { Link } from "@/i18n/navigation";
import type { Space } from "./queries";

/** Onglets des espaces de la boutique, défilables sur mobile. */
export function SpaceTabs({ spaces, current, allLabel }: { spaces: Space[]; current?: string; allLabel: string }) {
  const tab = (active: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm ${active ? "border-primary bg-primary text-white" : "border-primary/30 text-primary"}`;
  return (
    <nav aria-label="Espaces" data-scroll-x className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      <Link href="/boutique" className={tab(!current)} aria-current={!current ? "page" : undefined}>{allLabel}</Link>
      {spaces.map((s) => (
        <Link key={s.id} href={{ pathname: "/boutique", query: { espace: s.slug } }} className={tab(current === s.slug)} aria-current={current === s.slug ? "page" : undefined}>
          {s.name}
        </Link>
      ))}
    </nav>
  );
}
