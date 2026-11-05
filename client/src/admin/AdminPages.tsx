import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, Inbox, Mail, Paperclip, Plus, Replace, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Empty, ErrorState, Spinner } from "../components/ui";
import { api, ApiError, errorMessage, fieldErrors, setCsrf } from "../lib/api";
import { fmtBytes, fmtDate } from "../lib/format";
import { useDialogFocus } from "../lib/useDialogFocus";
import type { AuthUser, Inquiry, Media } from "../lib/types";
import { AdminPageHeader } from "./AdminLayout";
import { useAuth } from "./auth";
import { skillCategoriesCfg, skillsCfg } from "./configs";
import { UploadButton } from "./fields";
import { ConfirmDialog, ResourcePage, useToast } from "./ResourcePage";

const PASSWORD_HINT = "At least 10 characters, with upper-case, lower-case and a number.";

// ───────────── Auth screens ─────────────
function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  useEffect(() => {
    document.title = `${title} | BIDAAYE Admin`;
  }, [title]);
  return (
    <div className="grid min-h-dvh place-items-center bg-surface p-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="mx-auto mb-8 block w-fit text-brand dark:text-white" aria-label="BIDAAYE home">
          <Logo className="h-7 w-auto" />
        </Link>
        <div className="rounded-2xl border border-line bg-bg p-6 shadow-sm">
          <h1 className="text-xl font-extrabold">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ user: AuthUser; csrfToken: string }>("/auth/login", {
        body: { email: fd.get("email"), password: fd.get("password") },
      });
      setCsrf(r.csrfToken);
      qc.setQueryData(["auth", "me"], r.user);
      const next = params.get("next");
      nav(next && next.startsWith("/admin") ? next : "/admin", { replace: true });
    } catch (x) {
      setErr(
        x instanceof ApiError && x.status === 429
          ? x.message
          : x instanceof ApiError && x.status === 401
            ? "Email or password is incorrect."
            : errorMessage(x),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell title="Sign in to admin">
      <form onSubmit={submit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" autoComplete="username" required className="field" />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        </div>
        {err && (
          <p role="alert" className="text-sm font-medium text-danger">
            {err}
          </p>
        )}
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <Link to="/admin/forgot-password" className="link block text-center text-sm">
          Forgot your password?
        </Link>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<null | string>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <AuthShell title="Reset your password">
      {sent ? (
        <div className="mt-4 space-y-3" role="status">
          <p>If that email belongs to an account, a reset link has been created. It is valid for 30 minutes.</p>
          {sent === "server-log" && (
            <p className="rounded-lg bg-surface-2 p-3 text-sm">
              Email sending isn't set up on this server. Ask the server administrator to run <code>npm run admin:reset-password</code>, or
              configure SMTP.
            </p>
          )}
          <Link to="/admin/login" className="link block text-sm">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form
          className="mt-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              const r = await api<{ delivery: string }>("/auth/forgot-password", {
                body: { email: new FormData(e.currentTarget).get("email") },
              });
              setSent(r.delivery);
            } catch (x) {
              setErr(errorMessage(x));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <label htmlFor="fp-email" className="label">
              Account email
            </label>
            <input id="fp-email" name="email" type="email" required className="field" />
          </div>
          {err && <p className="text-sm text-danger">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </button>
          <Link to="/admin/login" className="link block text-center text-sm">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <AuthShell title="Choose a new password">
      {done ? (
        <div className="mt-4 space-y-3" role="status">
          <p>Your password was changed. All devices were signed out.</p>
          <Link to="/admin/login" className="btn btn-primary w-full">
            Sign in
          </Link>
        </div>
      ) : !token ? (
        <p className="mt-4 text-danger">This reset link is missing its token. Request a new one.</p>
      ) : (
        <form
          className="mt-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            if (fd.get("p1") !== fd.get("p2")) return setErr("The two passwords don't match.");
            setBusy(true);
            setErr(null);
            try {
              await api("/auth/reset-password", { body: { token, newPassword: fd.get("p1") } });
              setDone(true);
            } catch (x) {
              setErr(fieldErrors(x).newPassword ?? errorMessage(x));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <label htmlFor="p1" className="label">
              New password
            </label>
            <input id="p1" name="p1" type="password" autoComplete="new-password" required className="field" />
            <p className="hint">{PASSWORD_HINT}</p>
          </div>
          <div>
            <label htmlFor="p2" className="label">
              Repeat new password
            </label>
            <input id="p2" name="p2" type="password" autoComplete="new-password" required className="field" />
          </div>
          {err && <p className="text-sm text-danger">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

// ───────────── Dashboard ─────────────
type Overview = {
  counts: Record<string, number>;
  recentActivity: { id: string; action: string; entity: string; summary?: string; createdAt: string; user?: { name: string } | null }[];
  recentInquiries: { id: string; name: string; type: string; category?: string; status: string; createdAt: string }[];
};

export function DashboardPage() {
  const q = useQuery({ queryKey: ["admin", "overview"], queryFn: () => api<Overview>("/admin/overview") });
  const c = q.data?.counts;
  const stats: [string, number | undefined, string][] = [
    ["Projects", c?.projects, "/admin/projects"],
    ["Published projects", c?.publishedProjects, "/admin/projects"],
    ["Certificates", c?.certificates, "/admin/certificates"],
    ["Experience records", c?.experience, "/admin/experience"],
    ["Events", c?.events, "/admin/events"],
    ["Published articles", c?.publishedPosts, "/admin/posts"],
    ["Inquiries", c?.inquiries, "/admin/inquiries"],
    ["Visits (30 days)", c?.visits30, "/admin/analytics"],
    ["Visitors (30 days)", c?.uniqueVisitors30, "/admin/analytics"],
    ["CV downloads", c?.cvDownloads, "/admin/analytics"],
  ];
  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        actions={
          <>
            <Link to="/admin/projects?new=1" className="btn btn-outline btn-sm">
              <Plus className="size-4" /> Project
            </Link>
            <Link to="/admin/certificates?new=1" className="btn btn-outline btn-sm">
              <Plus className="size-4" /> Certificate
            </Link>
            <Link to="/admin/posts?new=1" className="btn btn-primary btn-sm">
              <Plus className="size-4" /> Article
            </Link>
          </>
        }
      />
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {c && (
        <>
          {c.newInquiries > 0 && (
            <Link
              to="/admin/inquiries"
              className="mb-6 flex items-center gap-3 rounded-xl border border-accent/50 bg-accent/10 p-4 font-semibold hover:border-accent"
            >
              <Inbox className="size-5" /> {c.newInquiries} new {c.newInquiries === 1 ? "inquiry" : "inquiries"} waiting for a reply
            </Link>
          )}
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {stats.map(([label, n, to]) => (
              <li key={label}>
                <Link to={to} className="block rounded-xl border border-line bg-bg p-4 hover:border-brand">
                  <span className="block text-sm text-muted">{label}</span>
                  <span className="mt-1 block font-display text-3xl font-extrabold [font-stretch:112%]">{n ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-line bg-bg p-5">
              <h2 className="text-lg font-bold">Recent inquiries</h2>
              {q.data!.recentInquiries.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {q.data!.recentInquiries.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 py-2.5">
                      <span
                        role="img"
                        className={`size-2 rounded-full ${i.status === "new" ? "bg-accent" : "bg-line"}`}
                        aria-label={i.status === "new" ? "New" : "Seen"}
                      />
                      <Link to={`/admin/inquiries?open=${i.id}`} className="flex-1 truncate font-medium hover:underline">
                        {i.name}
                      </Link>
                      <span className="text-sm text-muted">{i.category ?? "Contact"}</span>
                      <span className="text-sm text-muted">{fmtDate(i.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-muted">No inquiries yet.</p>
              )}
            </section>
            <section className="rounded-xl border border-line bg-bg p-5">
              <h2 className="text-lg font-bold">Recent admin activity</h2>
              <ul className="mt-3 divide-y divide-line">
                {q.data!.recentActivity.map((a) => (
                  <li key={a.id} className="py-2.5 text-sm">
                    <span className="font-medium">{a.user?.name ?? "System"}</span>{" "}
                    <span className="text-muted">{a.action.replace(/_/g, " ")}</span> {a.entity}
                    {a.summary && <span className="text-muted">: {a.summary}</span>}
                    <span className="block text-xs text-muted">{new Date(a.createdAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────── Inquiries ─────────────
export function InquiriesPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [confirmDel, setConfirmDel] = useState<Inquiry | null>(null);
  const { toast, node } = useToast();
  const q = useQuery({
    queryKey: ["admin", "inquiries", status, type, search],
    queryFn: () =>
      api<{ items: Inquiry[]; total: number }>("/admin/r/inquiries", {
        query: { "filter.status": status, "filter.type": type, search, pageSize: 200 },
      }),
  });
  const openId = params.get("open");
  const open = q.data?.items.find((i) => i.id === openId) ?? null;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "inquiries"] });
    qc.invalidateQueries({ queryKey: ["admin", "overview"] });
  };
  const setStat = useMutation({
    mutationFn: ({ id, s }: { id: string; s: Inquiry["status"] }) =>
      api(`/admin/r/inquiries/${id}`, { method: "PUT", body: { status: s } }),
    onSuccess: refresh,
    onError: (e) => toast(errorMessage(e), "err"),
  });
  const del = useMutation({
    mutationFn: (id: string) => api(`/admin/r/inquiries/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setConfirmDel(null);
      setParams({});
      toast("Inquiry deleted");
      refresh();
    },
  });
  const select = (i: Inquiry) => {
    setParams({ open: i.id });
    if (i.status === "new") setStat.mutate({ id: i.id, s: "read" });
  };
  const STATUS = { new: "New", read: "Read", replied: "Replied", archived: "Archived" } as const;

  return (
    <div>
      <AdminPageHeader title="Inquiries" intro="Messages from the Contact and Work With Me forms." />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          type="search"
          className="field !w-64"
          placeholder="Search name, email, message"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search inquiries"
        />
        <select className="field !w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="field !w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
          <option value="">All types</option>
          <option value="hire">Work inquiries</option>
          <option value="contact">Contact messages</option>
        </select>
      </div>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.data && !q.data.items.length && <Empty title="No inquiries here yet.">New messages from the site will appear here.</Empty>}
      {q.data && q.data.items.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          <ul className="max-h-[75vh] divide-y divide-line overflow-y-auto rounded-xl border border-line bg-bg">
            {q.data.items.map((i) => (
              <li key={i.id}>
                <button
                  onClick={() => select(i)}
                  className={`w-full px-4 py-3 text-left hover:bg-surface ${openId === i.id ? "bg-surface-2" : ""}`}
                >
                  <span className="flex items-center gap-2">
                    {i.status === "new" && <span role="img" className="size-2 shrink-0 rounded-full bg-accent" aria-label="New" />}
                    <span className={`flex-1 truncate ${i.status === "new" ? "font-bold" : "font-medium"}`}>{i.name}</span>
                    <span className="text-xs text-muted">{fmtDate(i.createdAt)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-muted">{i.category ?? i.subject ?? "Contact message"}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="rounded-xl border border-line bg-bg p-5">
            {!open ? (
              <p className="text-muted">Select an inquiry to read it.</p>
            ) : (
              <article>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{open.projectTitle || open.subject || open.category || "Message"}</h2>
                    <p className="mt-1 text-sm text-muted">
                      {open.type === "hire" ? "Work inquiry" : "Contact message"} · {new Date(open.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <select
                    className="field !w-auto"
                    value={open.status}
                    onChange={(e) => setStat.mutate({ id: open.id, s: e.target.value as Inquiry["status"] })}
                    aria-label="Status"
                  >
                    {Object.entries(STATUS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <dl className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {(
                    [
                      ["Name", open.name],
                      ["Email", open.email],
                      ["Organisation", open.organization],
                      ["Category", open.category],
                      ["Budget", open.budget],
                      ["Timeline", open.timeline],
                    ] as const
                  )
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-muted">{k}</dt>
                        <dd className="break-words font-medium">{v}</dd>
                      </div>
                    ))}
                </dl>
                <p className="mt-5 whitespace-pre-wrap rounded-lg bg-surface p-4">{open.message}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <a
                    className="btn btn-primary btn-sm"
                    href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.projectTitle || open.subject || "your message"}`)}`}
                    onClick={() => open.status !== "replied" && setStat.mutate({ id: open.id, s: "replied" })}
                  >
                    <Mail className="size-4" /> Reply by email
                  </a>
                  {open.attachment && (
                    <a className="btn btn-outline btn-sm" href={`/api/admin/inquiries/${open.id}/attachment`}>
                      <Paperclip className="size-4" /> Download attachment
                    </a>
                  )}
                  <button className="btn btn-ghost btn-sm ml-auto text-danger" onClick={() => setConfirmDel(open)}>
                    <Trash2 className="size-4" /> Delete
                  </button>
                </div>
              </article>
            )}
          </div>
        </div>
      )}
      {confirmDel && (
        <ConfirmDialog
          title="Delete inquiry?"
          body={`The message from ${confirmDel.name} will be permanently deleted.`}
          busy={del.isPending}
          onCancel={() => setConfirmDel(null)}
          onConfirm={() => del.mutate(confirmDel.id)}
        />
      )}
      {node}
    </div>
  );
}

// ───────────── Media library ─────────────
const FOLDERS = ["general", "profile", "projects", "certificates", "events", "blog", "documents", "logos", "seo"];

export function MediaPage() {
  const qc = useQueryClient();
  const [folder, setFolder] = useState("");
  const [search, setSearch] = useState("");
  const [sel, setSel] = useState<Media | null>(null);
  const [usage, setUsage] = useState<{ type: string; id: string }[] | null>(null);
  const [confirmForce, setConfirmForce] = useState(false);
  const { toast, node } = useToast();
  const replaceRef = useRef<HTMLInputElement>(null);
  const q = useQuery({
    queryKey: ["admin", "media", "lib", folder, search],
    queryFn: () => api<Media[]>("/admin/media", { query: { folder, search } }),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "media"] });

  const remove = async (m: Media, force = false) => {
    try {
      await api(`/admin/media/${m.id}`, { method: "DELETE", query: force ? { force: 1 } : undefined });
      toast("File deleted");
      setSel(null);
      setConfirmForce(false);
      refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setUsage((e.details as { usage: { type: string; id: string }[] })?.usage ?? []);
        setConfirmForce(true);
      } else toast(errorMessage(e), "err");
    }
  };

  return (
    <div>
      <AdminPageHeader
        title="Media library"
        intro="Images are resized and stripped of location metadata on upload. SVG and HTML files are refused for security."
        actions={
          <UploadButton
            folder={folder || "general"}
            onUploaded={() => {
              toast("Uploaded");
              refresh();
            }}
          />
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          type="search"
          className="field !w-64"
          placeholder="Search by file name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search media"
        />
        <select className="field !w-auto" value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Folder">
          <option value="">All folders</option>
          {FOLDERS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      {q.isLoading && <Spinner />}
      {q.data && !q.data.length && <Empty title="No files here yet.">Upload images, PDFs or Word documents.</Empty>}
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {q.data?.map((m) => (
            <li key={m.id}>
              <button
                onClick={() => {
                  setSel(m);
                  setUsage(null);
                }}
                className={`block w-full overflow-hidden rounded-lg border-2 bg-bg text-left ${sel?.id === m.id ? "border-brand" : "border-line hover:border-brand/50"}`}
              >
                <div className="aspect-square bg-surface">
                  {m.mimeType.startsWith("image/") ? (
                    <img src={m.url} alt={m.altText ?? ""} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full place-items-center text-muted">
                      <FileText className="size-8" />
                    </div>
                  )}
                </div>
                <p className="truncate p-2 text-xs font-medium">{m.originalName}</p>
              </button>
            </li>
          ))}
        </ul>
        {sel && (
          <aside className="h-fit rounded-xl border border-line bg-bg p-4 lg:sticky lg:top-6">
            {sel.mimeType.startsWith("image/") && <img src={sel.url} alt="" className="mb-3 w-full rounded-lg" />}
            <p className="break-all font-semibold">{sel.originalName}</p>
            <p className="text-sm text-muted">
              {fmtBytes(sel.size)}
              {sel.width ? ` · ${sel.width}×${sel.height}` : ""} · {sel.folder}
            </p>
            <label className="label mt-4" htmlFor="alt">
              Alt text
            </label>
            <input
              id="alt"
              key={sel.id}
              className="field"
              defaultValue={sel.altText ?? ""}
              onBlur={async (e) => {
                if (e.target.value === (sel.altText ?? "")) return;
                await api(`/admin/media/${sel.id}`, { method: "PATCH", body: { altText: e.target.value || null } });
                toast("Alt text saved");
                refresh();
              }}
            />
            <label className="label mt-3" htmlFor="url">
              File URL
            </label>
            <input id="url" className="field text-xs" readOnly value={sel.url} onFocus={(e) => e.target.select()} />
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={sel.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                <Download className="size-4" /> Open
              </a>
              <button className="btn btn-outline btn-sm" onClick={() => replaceRef.current?.click()}>
                <Replace className="size-4" /> Replace
              </button>
              <button className="btn btn-ghost btn-sm text-danger" onClick={() => remove(sel)}>
                <Trash2 className="size-4" /> Delete
              </button>
            </div>
            <p className="hint">Replacing keeps every page that uses this file pointing at the new version.</p>
            <input
              ref={replaceRef}
              type="file"
              className="sr-only"
              aria-hidden="true"
              tabIndex={-1}
              accept="image/png,image/jpeg,image/webp,image/gif,.pdf,.docx"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const fd = new FormData();
                fd.set("file", f);
                try {
                  const m = await api<Media>(`/admin/media/${sel.id}/replace`, { body: fd });
                  setSel(m);
                  toast("File replaced everywhere it was used");
                  refresh();
                  qc.invalidateQueries({ queryKey: ["public"] });
                } catch (x) {
                  toast(errorMessage(x), "err");
                } finally {
                  e.target.value = "";
                }
              }}
            />
          </aside>
        )}
      </div>
      {confirmForce && sel && (
        <ConfirmDialog
          title="This file is in use"
          body={
            <>
              It's used in:{" "}
              {usage
                ?.map((u) => u.type)
                .filter((v, i, a) => a.indexOf(v) === i)
                .join(", ")}
              . Deleting it will leave broken images or links there.
            </>
          }
          confirm="Delete anyway"
          onCancel={() => setConfirmForce(false)}
          onConfirm={() => remove(sel, true)}
        />
      )}
      {node}
    </div>
  );
}

// ───────────── Skills (two tabs) ─────────────
export function SkillsAdmin() {
  const [tab, setTab] = useState<"skills" | "cats">("skills");
  return (
    <div>
      <div className="mb-6 flex w-fit gap-1 rounded-xl bg-bg p-1 ring-1 ring-line" role="tablist">
        {(
          [
            ["skills", "Skills"],
            ["cats", "Categories"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "skills" ? (
        <ResourcePage key="s" cfg={{ ...skillsCfg, filters: undefined }} />
      ) : (
        <ResourcePage key="c" cfg={skillCategoriesCfg} />
      )}
    </div>
  );
}

// ───────────── Users ─────────────
type UserRow = AuthUser & { isActive: boolean; lastLoginAt?: string | null; createdAt: string };

export function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "users"], queryFn: () => api<UserRow[]>("/admin/users") });
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [delUser, setDelUser] = useState<UserRow | null>(null);
  const { toast, node } = useToast();
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "users"] });

  return (
    <div>
      <AdminPageHeader
        title="Users & roles"
        intro="Admins manage everything. Editors manage content, but can't manage users, the provider registry or certificate verification."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Add user
          </button>
        }
      />
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} />}
      {q.data && (
        <div className="overflow-x-auto rounded-xl border border-line bg-bg">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-line bg-surface text-xs text-muted">
              <tr>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Email</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Last sign-in</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((u) => (
                <tr key={u.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2.5 font-semibold">
                    {u.name} {u.id === me?.id && <span className="text-xs text-muted">(you)</span>}{" "}
                    {!u.isActive && <span className="text-xs text-danger">Deactivated</span>}
                  </td>
                  <td className="px-3 py-2.5">{u.email}</td>
                  <td className="px-3 py-2.5">{u.role === "ADMIN" ? "Admin" : "Editor"}</td>
                  <td className="px-3 py-2.5">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "Never"}</td>
                  <td className="px-3 py-2 text-right">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(u)}>
                      Edit
                    </button>
                    {u.id !== me?.id && (
                      <button className="btn btn-ghost btn-sm text-danger" onClick={() => setDelUser(u)}>
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <UserEditor
          user={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast("User saved");
            setEditing(null);
            refresh();
          }}
        />
      )}
      {delUser && (
        <ConfirmDialog
          title="Delete user?"
          body={`${delUser.email} will lose access immediately.`}
          onCancel={() => setDelUser(null)}
          onConfirm={async () => {
            try {
              await api(`/admin/users/${delUser.id}`, { method: "DELETE" });
              toast("User deleted");
              refresh();
            } catch (e) {
              toast(errorMessage(e), "err");
            }
            setDelUser(null);
          }}
        />
      )}
      {node}
    </div>
  );
}

function UserEditor({ user, onClose, onSaved }: { user: UserRow | null; onClose: () => void; onSaved: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useDialogFocus<HTMLDivElement>(onClose);
  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ue-title"
    >
      <form
        className="w-full max-w-md space-y-4 rounded-2xl bg-bg p-6 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setBusy(true);
          setErr(null);
          try {
            const body = { name: fd.get("name"), role: fd.get("role"), password: fd.get("password") || (user ? "" : undefined) };
            if (user) await api(`/admin/users/${user.id}`, { method: "PUT", body: { ...body, isActive: fd.get("isActive") === "on" } });
            else await api("/admin/users", { body: { ...body, email: fd.get("email") } });
            onSaved();
          } catch (x) {
            const fe = fieldErrors(x);
            setErr(Object.values(fe)[0] ?? errorMessage(x));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 id="ue-title" className="text-lg font-bold">
          {user ? "Edit user" : "Add user"}
        </h2>
        <div>
          <label className="label" htmlFor="u-name">
            Name
          </label>
          <input id="u-name" name="name" required defaultValue={user?.name} className="field" />
        </div>
        {!user && (
          <div>
            <label className="label" htmlFor="u-email">
              Email
            </label>
            <input id="u-email" name="email" type="email" required className="field" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="u-role">
            Role
          </label>
          <select id="u-role" name="role" defaultValue={user?.role ?? "EDITOR"} className="field">
            <option value="EDITOR">Editor</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="u-pw">
            {user ? "New password (optional)" : "Password"}
          </label>
          <input id="u-pw" name="password" type="password" autoComplete="new-password" required={!user} className="field" />
          <p className="hint">{PASSWORD_HINT}</p>
        </div>
        {user && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isActive" defaultChecked={user.isActive} className="size-5 accent-[var(--brand)]" /> Account active
          </label>
        )}
        {err && <p className="text-sm font-medium text-danger">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? "Saving…" : user ? "Save changes" : "Add user"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ───────────── Analytics ─────────────
type Analytics = {
  summary: { pageviews: number; visitors: number; cvDownloads: number; contactSubmissions: number };
  daily: { day: string; views: number; visitors: number }[];
  monthly: { month: string; views: number; visitors: number }[];
  topPages: { path: string; views: number }[];
  trafficSources: { source: string; views: number }[];
  inquiryCategories: { category: string; count: number }[];
  popularProjects: { title: string; slug: string; views: number }[];
  popularPosts: { title: string; slug: string; views: number }[];
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (days: number) => iso(new Date(Date.now() - days * 86400_000));

export function AnalyticsPage() {
  const [from, setFrom] = useState(() => daysAgo(29));
  const [to, setTo] = useState(() => daysAgo(0));
  const q = useQuery({
    queryKey: ["admin", "analytics", from, to],
    queryFn: () =>
      api<Analytics>("/admin/analytics", { query: { from: new Date(from).toISOString(), to: new Date(`${to}T23:59:59`).toISOString() } }),
  });
  const preset = (days: number) => {
    setFrom(daysAgo(days - 1));
    setTo(daysAgo(0));
  };
  const a = q.data;
  const tick = { fill: "var(--muted)", fontSize: 12 };
  return (
    <div>
      <AdminPageHeader
        title="Analytics"
        intro="Privacy-friendly: no cookies or third-party trackers, IP addresses aren't stored, and Do Not Track is respected. Bots and admin pages are excluded."
      />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="a-from">
            From
          </label>
          <input id="a-from" type="date" className="field" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="a-to">
            To
          </label>
          <input id="a-to" type="date" className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
        {[7, 30, 90].map((d) => (
          <button key={d} className="btn btn-outline btn-sm" onClick={() => preset(d)}>
            Last {d} days
          </button>
        ))}
      </div>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {a && (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(
              [
                ["Page views", a.summary.pageviews],
                ["Visitors", a.summary.visitors],
                ["CV downloads", a.summary.cvDownloads],
                ["Form submissions", a.summary.contactSubmissions],
              ] as const
            ).map(([l, n]) => (
              <div key={l} className="rounded-xl border border-line bg-bg p-4">
                <dt className="text-sm text-muted">{l}</dt>
                <dd className="mt-1 font-display text-3xl font-extrabold [font-stretch:112%]">{n}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-muted">A visitor is counted once per day.</p>
          <section className="mt-6 rounded-xl border border-line bg-bg p-5">
            <h2 className="text-lg font-bold">Daily traffic</h2>
            {a.daily.length ? (
              <div className="mt-4 h-64">
                <ResponsiveContainer>
                  <AreaChart data={a.daily.map((d) => ({ ...d, label: fmtDate(d.day) }))} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 8 }}
                      labelStyle={{ color: "var(--ink)" }}
                      itemStyle={{ color: "var(--ink)" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="views"
                      name="Page views"
                      stroke="#0072B0"
                      fill="#0072B0"
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      name="Visitors"
                      stroke="#F4811F"
                      fill="#F4811F"
                      fillOpacity={0.1}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-3 text-muted">No visits in this period yet.</p>
            )}
          </section>
          <section className="mt-6 rounded-xl border border-line bg-bg p-5">
            <h2 className="text-lg font-bold">Monthly trend (last 12 months)</h2>
            {a.monthly.length ? (
              <div className="mt-4 h-56">
                <ResponsiveContainer>
                  <BarChart
                    data={a.monthly.map((m) => ({
                      ...m,
                      label: new Date(m.month).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }),
                    }))}
                    margin={{ left: -20 }}
                  >
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
                    <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 8 }}
                      labelStyle={{ color: "var(--ink)" }}
                      itemStyle={{ color: "var(--ink)" }}
                    />
                    <Bar dataKey="views" name="Page views" fill="#0072B0" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-3 text-muted">No data yet.</p>
            )}
          </section>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <RankList title="Top pages" rows={a.topPages.map((p) => [p.path ?? "/", p.views])} />
            <RankList title="Traffic sources" rows={a.trafficSources.map((s) => [s.source, s.views])} />
            <RankList title="Popular projects" rows={a.popularProjects.map((p) => [p.title, p.views])} />
            <RankList title="Popular articles" rows={a.popularPosts.map((p) => [p.title, p.views])} />
            <RankList title="Inquiry categories" rows={a.inquiryCategories.map((c) => [c.category, c.count])} />
          </div>
        </>
      )}
    </div>
  );
}

function RankList({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="rounded-xl border border-line bg-bg p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length ? (
        <ul className="mt-3 space-y-2">
          {rows.map(([k, n]) => (
            <li key={k} className="text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate">{k}</span>
                <span className="font-semibold tabular-nums">{n}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-sm bg-surface-2">
                <div className="h-full rounded-sm bg-brand" style={{ width: `${(n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">No data in this period.</p>
      )}
    </section>
  );
}

// ───────────── Activity log ─────────────
export function AuditPage() {
  const q = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: () =>
      api<
        {
          id: string;
          action: string;
          entity: string;
          entityId?: string;
          summary?: string;
          ip?: string;
          createdAt: string;
          user?: { name: string; email: string } | null;
        }[]
      >("/admin/audit", { query: { take: 300 } }),
  });
  return (
    <div>
      <AdminPageHeader title="Activity log" intro="Sign-ins, failed sign-ins and every content change, newest first." />
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} />}
      {q.data && (
        <div className="overflow-x-auto rounded-xl border border-line bg-bg">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line bg-surface text-xs text-muted">
              <tr>
                <th className="px-3 py-2.5">When</th>
                <th className="px-3 py-2.5">Who</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Item</th>
                <th className="px-3 py-2.5">IP</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((a) => (
                <tr key={a.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-3 py-2">{new Date(a.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2">{a.user?.name ?? "—"}</td>
                  <td className={`px-3 py-2 ${a.action === "login_failed" ? "font-semibold text-danger" : ""}`}>
                    {a.action.replace(/_/g, " ")}
                  </td>
                  <td className="px-3 py-2">
                    {a.entity}
                    {a.summary && <span className="text-muted">: {a.summary}</span>}
                  </td>
                  <td className="px-3 py-2 text-muted">{a.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ───────────── My account ─────────────
export function AccountPage() {
  const { user } = useAuth();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="max-w-lg">
      <AdminPageHeader title="My account" />
      <div className="rounded-xl border border-line bg-bg p-5">
        <p className="font-semibold">{user?.name}</p>
        <p className="text-muted">
          {user?.email} · {user?.role === "ADMIN" ? "Admin" : "Editor"}
        </p>
      </div>
      <form
        className="mt-6 space-y-4 rounded-xl border border-line bg-bg p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          if (fd.get("n1") !== fd.get("n2")) return setMsg({ ok: false, text: "The two new passwords don't match." });
          setBusy(true);
          setMsg(null);
          try {
            await api("/auth/change-password", { body: { currentPassword: fd.get("cur"), newPassword: fd.get("n1") } });
            form.reset();
            setMsg({ ok: true, text: "Password changed. Your other devices were signed out." });
          } catch (x) {
            setMsg({ ok: false, text: fieldErrors(x).newPassword ?? errorMessage(x) });
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="text-lg font-bold">Change password</h2>
        <div>
          <label className="label" htmlFor="cur">
            Current password
          </label>
          <input id="cur" name="cur" type="password" autoComplete="current-password" required className="field" />
        </div>
        <div>
          <label className="label" htmlFor="n1">
            New password
          </label>
          <input id="n1" name="n1" type="password" autoComplete="new-password" required className="field" />
          <p className="hint">{PASSWORD_HINT}</p>
        </div>
        <div>
          <label className="label" htmlFor="n2">
            Repeat new password
          </label>
          <input id="n2" name="n2" type="password" autoComplete="new-password" required className="field" />
        </div>
        {msg && (
          <p role="status" className={`text-sm font-medium ${msg.ok ? "text-ok" : "text-danger"}`}>
            {msg.text}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Change password"}
        </button>
      </form>
    </div>
  );
}
