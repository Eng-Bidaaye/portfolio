import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Spinner } from "../components/ui";
import { api, ApiError, setCsrf } from "../lib/api";
import type { AuthUser } from "../lib/types";

type Ctx = { user: AuthUser | null; loading: boolean; refresh: () => Promise<unknown>; logout: () => Promise<void> };
const AuthCtx = createContext<Ctx>({ user: null, loading: true, refresh: async () => undefined, logout: async () => undefined });

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const r = await api<{ user: AuthUser | null; csrfToken: string | null }>("/auth/me");
      setCsrf(r.csrfToken);
      return r.user;
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  // A 401 anywhere in admin means the session ended (expired, signed out elsewhere).
  useEffect(() => {
    const unsub = qc.getQueryCache().subscribe((ev) => {
      const err = ev.query.state.error;
      if (err instanceof ApiError && err.status === 401 && ev.query.queryKey[0] === "admin") qc.setQueryData(["auth", "me"], null);
    });
    return unsub;
  }, [qc]);

  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setCsrf(null);
      qc.setQueryData(["auth", "me"], null);
      qc.removeQueries({ queryKey: ["admin"] });
    }
  };

  return (
    <AuthCtx.Provider value={{ user: q.data ?? null, loading: q.isLoading, refresh: () => q.refetch(), logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

export function RequireAuth({ children, role }: { children: ReactNode; role?: "ADMIN" }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading)
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="Checking your session" />
      </div>
    );
  if (!user) return <Navigate to={`/admin/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (role && user.role !== role)
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="mt-2 text-muted">Your account is an Editor account. Ask an admin if you need access to this page.</p>
      </div>
    );
  return <>{children}</>;
}
