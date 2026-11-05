import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  BarChart3,
  Briefcase,
  CalendarDays,
  ExternalLink,
  FileText,
  FolderKanban,
  GraduationCap,
  Image,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Moon,
  Navigation,
  Newspaper,
  ScrollText,
  Settings,
  Share2,
  Sparkles,
  Sun,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useDialogFocus } from "../lib/useDialogFocus";
import { Logo } from "../components/Logo";
import { api } from "../lib/api";
import { useTheme } from "../lib/site";
import { useAuth } from "./auth";

const GROUPS: {
  title: string;
  items: { to: string; label: string; Icon: typeof LayoutDashboard; admin?: boolean; badge?: "inquiries" }[];
}[] = [
  {
    title: "Overview",
    items: [
      { to: "/admin", label: "Dashboard", Icon: LayoutDashboard },
      { to: "/admin/analytics", label: "Analytics", Icon: BarChart3 },
      { to: "/admin/inquiries", label: "Inquiries", Icon: Inbox, badge: "inquiries" },
    ],
  },
  {
    title: "Content",
    items: [
      { to: "/admin/projects", label: "Projects", Icon: FolderKanban },
      { to: "/admin/experience", label: "Experience", Icon: Briefcase },
      { to: "/admin/certificates", label: "Certifications", Icon: BadgeCheck },
      { to: "/admin/education", label: "Education", Icon: GraduationCap },
      { to: "/admin/skills", label: "Skills", Icon: Sparkles },
      { to: "/admin/events", label: "Events", Icon: CalendarDays },
      { to: "/admin/posts", label: "Blog", Icon: Newspaper },
      { to: "/admin/services", label: "Services", Icon: Wrench },
      { to: "/admin/testimonials", label: "Testimonials", Icon: MessageSquareQuote },
    ],
  },
  {
    title: "Site",
    items: [
      { to: "/admin/settings", label: "Homepage & profile", Icon: Settings },
      { to: "/admin/documents", label: "CV & documents", Icon: FileText },
      { to: "/admin/media", label: "Media library", Icon: Image },
      { to: "/admin/navigation", label: "Navigation", Icon: Navigation },
      { to: "/admin/social", label: "Social links", Icon: Share2 },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/admin/users", label: "Users & roles", Icon: Users, admin: true },
      { to: "/admin/audit", label: "Activity log", Icon: ScrollText, admin: true },
      { to: "/admin/account", label: "My account", Icon: UserCog },
    ],
  },
];

function MobileNav({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose);
  return (
    <div ref={ref} className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close menu"
        className="absolute inset-0 cursor-default bg-navy/50"
        onClick={onClose}
      />
      <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-bg">
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <Logo className="h-5 w-auto text-brand dark:text-white" />
          <button className="btn btn-ghost btn-sm !px-2" onClick={onClose} aria-label="Close menu">
            <X className="size-6" />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const { pathname } = useLocation();
  // Remembers which page the menu was opened on, so navigating to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const ov = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => api<{ counts: { newInquiries: number } }>("/admin/overview"),
    staleTime: 60_000,
  });

  const nav = (
    <nav aria-label="Admin" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1.5 text-xs font-semibold text-muted">{g.title}</p>
          <ul>
            {g.items
              .filter((i) => !i.admin || user?.role === "ADMIN")
              .map(({ to, label, Icon, badge }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === "/admin"}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-[0.92rem] font-medium ${isActive ? "bg-brand text-white" : "text-ink hover:bg-surface-2"}`
                    }
                  >
                    <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                    <span className="flex-1">{label}</span>
                    {badge && ov.data?.counts.newInquiries ? (
                      <span className="rounded-md bg-accent px-1.5 text-xs font-bold text-navy">{ov.data.counts.newInquiries}</span>
                    ) : null}
                  </NavLink>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-line p-3">
      <p className="truncate px-2 text-sm font-semibold">{user?.name}</p>
      <p className="truncate px-2 text-xs text-muted">
        {user?.email} · {user?.role === "ADMIN" ? "Admin" : "Editor"}
      </p>
      <div className="mt-2 flex gap-1">
        <a href="/" target="_blank" rel="noopener" className="btn btn-ghost btn-sm flex-1">
          <ExternalLink className="size-4" /> View site
        </a>
        <button className="btn btn-ghost btn-sm !px-2.5" onClick={toggle} aria-label={dark ? "Light mode" : "Dark mode"}>
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        <button className="btn btn-ghost btn-sm !px-2.5" onClick={() => logout()} aria-label="Sign out" title="Sign out">
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-bg lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-line px-5">
          <Logo className="h-5 w-auto text-brand dark:text-white" />
          <span className="text-xs font-semibold text-muted">Admin</span>
        </div>
        {nav}
        {footer}
      </aside>
      <div className="flex h-14 items-center justify-between border-b border-line bg-bg px-4 lg:hidden">
        <Logo className="h-5 w-auto text-brand dark:text-white" />
        <button className="btn btn-ghost btn-sm !px-2" onClick={() => setOpen(true)} aria-label="Open admin menu">
          <Menu className="size-6" />
        </button>
      </div>
      {open && (
        <MobileNav onClose={() => setOpen(false)}>
          {nav}
          {footer}
        </MobileNav>
      )}
      <main className="min-w-0 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}

export function AdminPageHeader({ title, intro, actions }: { title: string; intro?: string; actions?: React.ReactNode }) {
  useEffect(() => {
    document.title = `${title} | BIDAAYE Admin`;
  }, [title]);
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold md:text-3xl">{title}</h1>
        {intro && <p className="mt-1 max-w-2xl text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
