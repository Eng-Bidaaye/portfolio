import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "./api";
import type { SiteData } from "./types";

export const useSite = () => useQuery({ queryKey: ["site"], queryFn: () => api<SiteData>("/public/site"), staleTime: 60_000 });

export function usePublic<T>(key: unknown[], path: string, query?: Record<string, string | number | undefined>) {
  return useQuery({ queryKey: ["public", ...key, query], queryFn: () => api<T>(`/public${path}`, { query }), staleTime: 30_000 });
}

/** Client-side title/description updates (the server already injects them for crawlers). */
export function usePageMeta(title?: string | null, description?: string | null) {
  const { data } = useSite();
  useEffect(() => {
    const tpl = data?.seo?.titleTemplate ?? "%s | BIDAAYE";
    document.title = title ? tpl.replace("%s", title) : (data?.seo?.defaultTitle ?? "Aweis Ahmed Sabrie — BIDAAYE");
    const desc = description ?? data?.seo?.description;
    if (desc) {
      let m = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!m) {
        m = document.createElement("meta");
        m.name = "description";
        document.head.appendChild(m);
      }
      m.content = desc;
    }
  }, [title, description, data?.seo]);
}

/** Privacy-friendly pageview beacon — no cookies; server hashes IP+UA with a daily salt. */
export function usePageTracking() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    const body = JSON.stringify({ type: "pageview", path: pathname, referrer: document.referrer || undefined });
    const t = window.setTimeout(() => {
      fetch("/api/public/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(
        () => undefined,
      );
    }, 300);
    return () => window.clearTimeout(t);
  }, [pathname]);
}

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("bid-theme", next ? "dark" : "light");
    } catch {
      /* storage unavailable — theme still applies for this visit */
    }
    setDark(next);
  };
  return { dark, toggle };
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}
