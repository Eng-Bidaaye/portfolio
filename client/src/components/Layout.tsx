import { ChevronDown, Download, Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { usePageTracking, useSite, useTheme } from "../lib/site";
import { useDialogFocus } from "../lib/useDialogFocus";
import { Logo } from "./Logo";
import { SmartLink, SocialIcon } from "./ui";

const FALLBACK_NAV = [
  ["Home", "/"],
  ["About", "/about"],
  ["Projects", "/projects"],
  ["Contact", "/contact"],
];

const PRIMARY_LINKS = ["/", "/about", "/projects", "/services", "/contact"];

function closeMoreOnEscape(details: HTMLDetailsElement | null) {
  if (!details) return;
  const close = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !details.open) return;
    details.open = false;
    details.querySelector("summary")?.focus();
  };
  details.addEventListener("keydown", close);
  return () => details.removeEventListener("keydown", close);
}

function ThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      className="btn btn-ghost btn-sm !px-2.5"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}

function MobileMenu({ items, hasCv, onClose }: { items: string[][]; hasCv: boolean; onClose: () => void }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  // Portal: the header's backdrop-filter would otherwise trap this fixed overlay inside its 64px height.
  return createPortal(
    <div ref={ref} className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close menu"
        className="absolute inset-0 cursor-default bg-navy/50"
        onClick={onClose}
      />
      <div id="mobile-nav" className="absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col bg-bg shadow-2xl">
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <Logo className="h-6 w-auto text-brand dark:text-white" />
          <button className="btn btn-ghost btn-sm !px-2.5" onClick={onClose} aria-label="Close menu" data-autofocus>
            <X className="size-6" />
          </button>
        </div>
        <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-3 py-4">
          {items
            .filter(([, href]) => href !== "/api/public/cv" || hasCv)
            .map(([label, href]) => (
              <SmartLink key={href} href={href} className="block rounded-lg px-3 py-3 text-lg font-medium hover:bg-surface-2">
                {label}
              </SmartLink>
            ))}
        </nav>
        <div className="grid gap-2 border-t border-line p-4">
          <SmartLink href="/hire" className="btn btn-accent">
            Hire Me
          </SmartLink>
          {hasCv && (
            <a href="/api/public/cv" className="btn btn-outline">
              <Download className="size-4" /> Download my CV
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function Header() {
  const { data } = useSite();
  const { pathname } = useLocation();
  // Remembers which page the menu was opened on, so navigating to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);

  const hasCv = !!data?.cv;
  const items = (data?.nav.header.length ? data.nav.header.map((n) => [n.label, n.href]) : FALLBACK_NAV).filter(
    ([, href]) => href !== "/api/public/cv" || hasCv,
  );
  const primary = PRIMARY_LINKS.flatMap((path) => items.filter(([, href]) => href === path));
  const secondary = items.filter(([, href]) => !PRIMARY_LINKS.includes(href));
  const navCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-2.5 py-1.5 text-[0.92rem] font-medium transition-colors ${isActive ? "text-brand-ink" : "text-ink hover:text-brand-ink"}`;

  const navItem = ([label, href]: string[]) =>
    href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/api") ? (
      <NavLink key={href} to={href} end={href === "/"} className={navCls}>
        {label}
      </NavLink>
    ) : (
      <SmartLink key={href} href={href} className="rounded-md px-2.5 py-1.5 text-[0.92rem] font-medium hover:text-brand-ink">
        {label}
      </SmartLink>
    );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur supports-[backdrop-filter]:bg-bg/75">
      <a href="#main" className="skip-link btn btn-primary btn-sm">
        Skip to content
      </a>
      <div className="wrap flex h-16 items-center gap-4">
        <SmartLink href="/" className="shrink-0 text-brand dark:text-white" aria-label="BIDAAYE home">
          <Logo className="h-6 w-auto md:h-7" />
        </SmartLink>
        <nav aria-label="Main" className="ml-auto hidden items-center xl:flex">
          {primary.map(navItem)}
          {secondary.length > 0 && (
            <details key={pathname} className="relative" ref={closeMoreOnEscape}>
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md px-2.5 py-1.5 text-[0.92rem] font-medium hover:text-brand-ink [&::-webkit-details-marker]:hidden">
                More <ChevronDown className="size-3.5" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-full mt-2 grid min-w-44 gap-0.5 rounded-lg border border-line bg-bg p-2 shadow-lg">
                {secondary.map(navItem)}
              </div>
            </details>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-1 xl:ml-2">
          <ThemeToggle />
          <SmartLink href="/hire" className="btn btn-accent btn-sm hidden sm:inline-flex">
            Hire Me
          </SmartLink>
          <button
            className="btn btn-ghost btn-sm !px-2.5 xl:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            <Menu className="size-6" />
          </button>
        </div>
      </div>

      {open && <MobileMenu items={[...primary, ...secondary]} hasCv={hasCv} onClose={() => setOpen(false)} />}
    </header>
  );
}

function Footer({ flush = false }: { flush?: boolean }) {
  const { data } = useSite();
  const p = data?.profile;
  const year = new Date().getFullYear();
  return (
    <footer className={`${flush ? "" : "mt-16"} bg-navy text-white`} style={{ ["--logo-accent" as string]: "#F4811F" }}>
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo className="h-7 w-auto text-white" />
          <p className="mt-4 max-w-sm text-[#c4d4e3]">{data?.footer?.text ?? p?.tagline}</p>
          {p?.headline && <p className="mt-3 text-sm text-[#9fb3c8]">{p.headline}</p>}
        </div>
        <div>
          <h2 className="font-display text-base font-bold text-white">Explore</h2>
          <ul className="mt-3 space-y-2 text-[#c4d4e3]">
            {(data?.nav.header ?? []).slice(1, 7).map((n) => (
              <li key={n.id}>
                <SmartLink href={n.href} className="hover:text-white hover:underline">
                  {n.label}
                </SmartLink>
              </li>
            ))}
            {(data?.nav.footer ?? [])
              .filter((n) => n.href !== "/api/public/cv" || data?.cv)
              .map((n) => (
                <li key={n.id}>
                  <SmartLink href={n.href} className="hover:text-white hover:underline">
                    {n.label}
                  </SmartLink>
                </li>
              ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-base font-bold text-white">Get in touch</h2>
          <ul className="mt-3 space-y-2 text-[#c4d4e3]">
            {p?.emails?.map((e) => (
              <li key={e.email}>
                <a href={`mailto:${e.email}`} className="break-all hover:text-white hover:underline">
                  {e.email}
                </a>
              </li>
            ))}
            {p?.location && <li>{p.location}</li>}
          </ul>
          {data?.footer?.showSocial !== false && (
            <div className="mt-4 flex flex-wrap gap-2">
              {data?.social.map((s) => (
                <SmartLink
                  key={s.id}
                  href={s.url}
                  aria-label={s.label}
                  className="grid size-10 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                >
                  <SocialIcon platform={s.platform} />
                </SmartLink>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-wrap items-center justify-between gap-2 py-5 text-sm text-[#9fb3c8]">
          <span>
            © {year} {data?.footer?.copyright ?? "BIDAAYE"}
          </span>
          <span>{p?.secondaryStatement ?? "Think. Build. Innovate."}</span>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout() {
  usePageTracking();
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0 });
      return;
    }
    // Links like /about#privacy: the router doesn't scroll to anchors, and content above the
    // target may still be loading, so scroll now and again once the layout has settled.
    const scroll = () => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    const timers = [0, 400, 1000].map((ms) => window.setTimeout(scroll, ms));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pathname, hash]);
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer flush={pathname === "/"} />
    </div>
  );
}
