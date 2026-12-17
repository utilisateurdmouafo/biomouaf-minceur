"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { CartLink } from "./CartLink";
import { logout } from "@/features/auth/actions";
import { SpaceIcon } from "./SpaceIcon";
import { LiveBell } from "@/features/notifications/LiveBell";
import { InstallPrompt } from "@/features/install/InstallPrompt";

type Labels = Record<
  | "home" | "shop" | "promos" | "appointment" | "quote" | "results" | "account" | "login" | "cart" | "pro" | "menu" | "closeMenu"
  | "myOrders" | "language" | "whatsapp" | "call" | "contact" | "mainNav" | "bookAppointment" | "requestQuote" | "spaces" | "bell" | "logout",
  string
>;

/** Couleur du bandeau « Connecté : … » selon le profil, pour savoir d'un coup d'œil qui on est pendant les tests. */
const ROLE_TINT: Record<string, string> = {
  client: "bg-sky-50 text-sky-900",
  gerant: "bg-amber-50 text-amber-900",
  boutique: "bg-emerald-50 text-emerald-900",
  livreur: "bg-violet-50 text-violet-900",
  dieteticien: "bg-rose-50 text-rose-900",
  dieteticienne_principale: "bg-rose-50 text-rose-900",
};

type Props = {
  logo: string; brandName: string; phone: string; loggedIn: boolean; accountHref: string; proHref: string | null;
  unread: number; role?: string; userId?: string; whoami?: { name: string; role: string } | null; promoCount: number; spaces: { slug: string; name: string }[]; labels: Labels;
};

const PROMOS = { pathname: "/boutique", query: { filtre: "promos" } } as const;

/** Barre collante (logo, onglets sur grand écran, panier, cloche, menu) et menu latéral qui glisse depuis la droite. */
export function SiteHeader(p: Props) {
  const { labels: t } = p;
  const pathname = usePathname();
  const search = useSearchParams();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 4);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  // Une page choisie dans le menu ferme le menu
  useEffect(() => setOpen(false), [pathname, search]);

  const filtre = search.get("filtre");
  const tabs = [
    { href: "/boutique", label: t.shop, active: pathname === "/boutique" && filtre !== "promos" },
    { href: PROMOS, label: t.promos, active: pathname === "/boutique" && filtre === "promos", count: p.promoCount },
    { href: "/rendez-vous", label: t.appointment, active: pathname.startsWith("/rendez-vous") },
    { href: "/devis", label: t.quote, active: pathname.startsWith("/devis") },
    { href: "/temoignages", label: t.results, active: pathname.startsWith("/temoignages") },
  ];
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <>
      <header
        className={`sticky top-0 z-30 border-b bg-[#fbfaf5]/85 backdrop-blur-md backdrop-saturate-150 transition-[box-shadow,border-color] duration-200 ${scrolled ? "border-transparent shadow-[0_6px_20px_rgba(31,42,26,0.10)]" : "border-primary/10"}`}
        data-testid="site-header"
        data-scrolled={scrolled || undefined}
      >
        <div className="mx-auto flex h-16 max-w-[1080px] items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={p.brandName}>
            <Image src={p.logo} alt="" width={44} height={44} priority className="shrink-0 drop-shadow-[0_6px_12px_rgba(10,122,42,0.22)]" />
            <span className="hidden whitespace-nowrap font-serif text-[22px] font-medium leading-tight tracking-[-0.015em] text-ink sm:inline lg:hidden xl:inline">{p.brandName}</span>
          </Link>

          <nav aria-label={t.mainNav} className="mx-auto hidden items-center gap-0.5 lg:flex">
            {tabs.map((tab) => (
              <Link
                key={tab.label}
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={`inline-flex h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[15px] font-medium transition-colors duration-200 ${tab.active ? "bg-primary text-white shadow-[0_6px_14px_rgba(10,122,42,0.25)]" : "text-ink/75 hover:bg-primary/10 hover:text-ink"}`}
              >
                {tab.label}
                {!!tab.count && <Count n={tab.count} inverted={tab.active} />}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0">
            <CartLink label={t.cart} />
            {p.loggedIn ? (
              <>
                <LiveBell initial={p.unread} label={t.bell} role={p.role ?? "client"} userId={p.userId ?? null} />
                <InstallPrompt />
              </>
            ) : (
            <Link href="/notifications" className="relative inline-flex size-10 items-center justify-center rounded-full hover:bg-black/5" aria-label={t.bell} data-testid="bell">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {p.unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-white" data-testid="bell-count">
                    {p.unread > 99 ? "99+" : p.unread}
                  </span>
                )}
              </Link>
            )}
            {p.loggedIn ? (
              <Link href={p.proHref ?? p.accountHref} className="btn ml-1 hidden min-h-11 whitespace-nowrap border border-primary/15 bg-white px-4 text-ink shadow-sm hover:bg-primary/5 lg:inline-flex" data-testid="account-link">
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM5 21a7 7 0 0 1 14 0" /></svg>
                {p.proHref ? t.pro : t.account}
              </Link>
            ) : (
              <Link href="/connexion" className="btn ml-1 hidden min-h-11 whitespace-nowrap border border-primary/15 bg-white px-4 text-ink shadow-sm hover:bg-primary/5 lg:inline-flex" data-testid="login-link">
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM5 21a7 7 0 0 1 14 0" /></svg>
                {t.login}
              </Link>
            )}
            <button
              ref={menuButton}
              type="button"
              onClick={() => setOpen(true)}
              aria-label={t.menu}
              aria-expanded={open}
              aria-controls="site-menu"
              data-testid="menu-button"
              className="inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-black/5"
            >
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
        {p.whoami && (
          <div className={`border-t border-black/5 ${ROLE_TINT[p.role ?? "client"] ?? ROLE_TINT.client}`} data-testid="role-badge" data-role={p.role}>
            <p className="mx-auto flex max-w-[1080px] items-center gap-2 px-4 py-1 text-[13px] leading-5 sm:px-6">
              <span aria-hidden>👤</span>
              <span className="min-w-0 truncate">{p.whoami.name}</span>
              <span className="shrink-0 rounded-full bg-white/80 px-2 font-semibold">{p.whoami.role}</span>
            </p>
          </div>
        )}
      </header>
      <SiteMenu {...p} open={open} onClose={() => setOpen(false)} returnFocus={menuButton} />
    </>
  );
}

function Count({ n, inverted = false }: { n: number; inverted?: boolean }) {
  return (
    <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5 ${inverted ? "bg-white text-primary" : "bg-accent text-white"}`} data-testid="promo-count">
      {n}
    </span>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), select, input, [tabindex]:not([tabindex="-1"])';

function SiteMenu(p: Props & { open: boolean; onClose: () => void; returnFocus: React.RefObject<HTMLButtonElement | null> }) {
  const { labels: t, open, onClose } = p;
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const back = p.returnFocus.current;
    close.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !panel.current) return;
      // Le focus reste dans le menu
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      back?.focus();
    };
  }, [open, onClose, p.returnFocus]);

  const switchTo = (l: string) => {
    if (l === locale) return;
    router.replace(`${pathname}${search.size ? `?${search}` : ""}`, { locale: l as "fr" | "en" });
  };
  const wa = `https://wa.me/${p.phone.replace(/\D/g, "")}`;
  const row = "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink hover:bg-primary/5";

  return (
    <div className={open ? "" : "pointer-events-none"} aria-hidden={!open}>
      <div
        className={`fixed inset-0 z-40 bg-black/45 transition-opacity duration-[220ms] ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
        data-testid="menu-backdrop"
      />
      <div
        id="site-menu"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t.menu}
        inert={!open}
        data-testid="site-menu"
        data-open={open || undefined}
        className={`drawer-panel ${open ? "visible" : "invisible"}`}
        style={{ transform: open ? `translateX(${drag}px)` : "translateX(100%)", transition: drag ? "none" : undefined }}
        // Un lien touché ferme le menu tout de suite, sans attendre que la page suivante soit prête
        onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a[href]")) onClose(); }}
        onTouchStart={(e) => { start.current = e.touches[0].clientX; }}
        onTouchMove={(e) => { if (start.current !== null) setDrag(Math.max(0, e.touches[0].clientX - start.current)); }}
        onTouchEnd={() => { if (drag > 70) onClose(); setDrag(0); start.current = null; }}
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <span className="font-serif text-lg font-semibold text-primary">{t.menu}</span>
          <button ref={close} type="button" onClick={onClose} aria-label={t.closeMenu} data-testid="menu-close" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-black/5">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 pb-4">
          <div className="grid gap-2 px-1">
            <Link href="/rendez-vous" prefetch className="btn-primary w-full">{t.bookAppointment}</Link>
            <Link href="/devis" className="btn-outline w-full">{t.requestQuote}</Link>
          </div>

          <nav aria-label={t.spaces} className="space-y-0.5">
            <Link href={PROMOS} className={row} data-testid="menu-promos">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-accent/10 text-accent" aria-hidden>%</span>
              <span className="flex-1">{t.promos}</span>
              {p.promoCount > 0 && <Count n={p.promoCount} />}
            </Link>
            {p.spaces.map((s) => (
              <Link key={s.slug} href={{ pathname: "/boutique", query: { filtre: s.slug } }} className={row} data-testid="menu-space">
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary"><SpaceIcon slug={s.slug} /></span>
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
              </Link>
            ))}
            <Link href="/temoignages" className={row} data-testid="menu-results">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-gold/30 text-gold-ink" aria-hidden>★</span>
              <span className="flex-1">{t.results}</span>
            </Link>
          </nav>

          <div className="space-y-0.5 border-t border-black/5 pt-3">
            {!p.loggedIn && <Link href="/connexion" className={row} data-testid="menu-login"><UserIcon />{t.login}</Link>}
            {p.loggedIn && !p.proHref && (
              <>
                <Link href="/compte" prefetch className={row} data-testid="menu-account"><UserIcon />{t.account}</Link>
                <Link href={{ pathname: "/compte", hash: "commandes" }} className={row}><BagIcon />{t.myOrders}</Link>
              </>
            )}
            {p.proHref && <Link href={p.proHref} prefetch className={row} data-testid="menu-pro"><BriefcaseIcon />{t.pro}</Link>}
            {p.loggedIn && (
              <form action={logout} onSubmit={() => p.onClose()}>
                <button type="submit" className={`${row} w-full text-left text-red-700`} data-testid="menu-logout"><LogoutIcon />{t.logout}</button>
              </form>
            )}
          </div>
        </div>

        <div className="space-y-3 border-t border-black/5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-ink/70">{t.language}</span>
            <div className="inline-flex rounded-full bg-black/5 p-0.5" role="group" aria-label={t.language}>
              {routing.locales.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => switchTo(l)}
                  aria-pressed={l === locale}
                  data-testid={`locale-${l}`}
                  className={`min-h-8 rounded-full px-3.5 text-xs font-bold transition-colors ${l === locale ? "bg-white text-primary shadow-sm" : "text-ink/60"}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a href={wa} target="_blank" rel="noopener" className="btn min-h-10 border border-[#1f9d55]/30 px-2 text-xs text-[#167a42]" aria-label={t.whatsapp}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 .9c.3.1.5.2.5.3.1.1.1.6-.1 1.1Z" /></svg>
              WhatsApp
            </a>
            <a href={`tel:${p.phone}`} className="btn min-h-10 border border-primary/30 px-2 text-xs text-primary" aria-label={t.call}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" /></svg>
              {formatPhone(p.phone)}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^237/, "");
  return d.length === 9 ? `${d[0]} ${d.slice(1, 3)} ${d.slice(3, 5)} ${d.slice(5, 7)} ${d.slice(7)}` : phone;
}

const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const wrap = "inline-flex size-8 items-center justify-center rounded-full bg-black/5 text-ink/70";
function UserIcon() { return <span className={wrap}><svg {...icon}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg></span>; }
function BagIcon() { return <span className={wrap}><svg {...icon}><path d="M6 7h12l-1 13H7z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg></span>; }
function LogoutIcon() { return <span className={wrap}><svg {...icon}><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h11" /></svg></span>; }
function BriefcaseIcon() { return <span className={wrap}><svg {...icon}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /></svg></span>; }
