"use client";
import { useEffect, useRef, useState } from "react";
import { useLinkStatus } from "next/link";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

/** Onglets de l'espace pro : défilement horizontal signalé par un fondu et une flèche, onglet actif souligné et ramené en vue. */
export function ProNav({ links, moreLabel, children }: { links: { href: string; label: string }[]; moreLabel: string; children?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // Précharge tous les onglets en arrière-plan, un par un, pour que le clic soit instantané
  useEffect(() => {
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      if (i >= links.length) return;
      router.prefetch(links[i++].href, { kind: "full" } as never);
      timer = setTimeout(next, 400);
    };
    timer = setTimeout(next, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois par chargement de l'espace pro
  }, []);
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const active = links.filter((l) => pathname === l.href || pathname.startsWith(`${l.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    el.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { el.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [pathname]);

  return (
    <div className="relative -mx-3 border-b border-black/10 sm:mx-0" data-testid="pro-nav">
      <div ref={ref} className="flex gap-1 overflow-x-auto px-3 [scrollbar-width:none] sm:px-0 [&::-webkit-scrollbar]:hidden" data-scroll-x>
        {links.map((l) => {
          const on = l.href === active;
          return (
            <Link key={l.href} href={l.href} prefetch aria-current={on ? "page" : undefined}
              className={`relative shrink-0 whitespace-nowrap px-3 py-2.5 text-sm transition-colors after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:transition-colors ${on ? "font-semibold text-primary after:bg-primary" : "text-ink/70 after:bg-transparent hover:text-ink"}`}>
              {l.label}
              <PendingBar />
            </Link>
          );
        })}
        {children}
      </div>
      <div aria-hidden className={`pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-bg to-transparent transition-opacity ${edges.left ? "opacity-100" : "opacity-0"}`} />
      <div className={`absolute inset-y-0 right-0 flex items-center bg-gradient-to-l from-bg via-bg/90 to-transparent pl-6 transition-opacity ${edges.right ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <button type="button" aria-label={moreLabel} tabIndex={edges.right ? 0 : -1} data-testid="pro-nav-more"
          onClick={() => ref.current?.scrollBy({ left: ref.current.clientWidth * 0.7, behavior: "smooth" })}
          className="mr-1 grid size-8 place-items-center rounded-full bg-white text-primary shadow-sm ring-1 ring-black/10">
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="M8 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </div>
  );
}

/** Pendant le chargement de l'onglet touché : barre animée tout de suite, même si le serveur est lent. */
function PendingBar() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden data-testid="nav-pending" className="absolute inset-x-2 bottom-0 h-[3px] animate-pulse rounded-full bg-accent" /> : null;
}
