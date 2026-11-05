import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, Pencil, Plus, Search, Star, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Empty, ErrorState, Spinner } from "../components/ui";
import { api, ApiError, errorMessage, fieldErrors } from "../lib/api";
import { useDialogFocus } from "../lib/useDialogFocus";
import { AdminPageHeader } from "./AdminLayout";
import { FormFields, initialValues, serialize, type FieldDef } from "./fields";

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- the editor is generic: each resource defines its own fields at runtime

export type Column = { key: string; label: string; render?: (r: Row) => ReactNode; className?: string };

export type ResourceConfig = {
  resource: string;
  title: string;
  singular: string;
  intro?: string;
  columns: Column[];
  fields: FieldDef[];
  defaults?: Row;
  filters?: { key: string; label: string; options: { value: string; label: string }[] }[];
  publishKey?: string; // boolean field toggled from the list
  featureKey?: string;
  sortable?: boolean;
  viewPath?: (r: Row) => string | null;
  /** Renders above the form inside the editor (e.g. certificate URL detector). */
  editorTop?: (ctx: { values: Row; set: (k: string, v: unknown) => void; record: Row | null }) => ReactNode;
  /** Extra actions per row. */
  rowActions?: (r: Row, refresh: () => void) => ReactNode;
  allowCreate?: boolean;
  allowDuplicateRetry?: boolean;
};

export function useToast() {
  const [msg, setMsg] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-[70] max-w-sm rounded-xl px-4 py-3 font-medium text-white shadow-xl ${msg.tone === "ok" ? "bg-ok" : "bg-danger"}`}
    >
      {msg.text}
    </div>
  ) : null;
  return { toast: (text: string, tone: "ok" | "err" = "ok") => setMsg({ text, tone }), node };
}

export function ConfirmDialog({
  title,
  body,
  confirm = "Delete",
  onConfirm,
  onCancel,
  busy,
}: {
  title: string;
  body: ReactNode;
  confirm?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  const ref = useDialogFocus<HTMLDivElement>(onCancel);
  return (
    <div
      ref={ref}
      className="fixed inset-0 z-[65] grid place-items-center bg-navy/60 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cd-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-bg p-6 shadow-2xl">
        <h2 id="cd-title" className="text-lg font-bold">
          {title}
        </h2>
        <div className="mt-2 text-muted">{body}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn btn-outline btn-sm" onClick={onCancel} data-autofocus>
            Cancel
          </button>
          <button className="btn btn-danger btn-sm" onClick={onConfirm} disabled={busy}>
            {busy ? "Working…" : confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResourcePage({ cfg }: { cfg: ResourceConfig }) {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  // Deep links from the dashboard: ?new=1 opens a blank editor, ?edit=<id> loads that record.
  const [editing, setEditing] = useState<Row | "new" | null>(() => (params.get("new") === "1" ? "new" : null));
  const [deepLinkId] = useState(() => params.get("edit"));
  const [deleting, setDeleting] = useState<Row | null>(null);
  const { toast, node: toastNode } = useToast();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const key = ["admin", cfg.resource, { debounced, page, filters }];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<{ items: Row[]; total: number; pageSize: number }>(`/admin/r/${cfg.resource}`, {
        query: {
          search: debounced,
          page,
          pageSize: 50,
          ...Object.fromEntries(Object.entries(filters).map(([k, v]) => [`filter.${k}`, v])),
        },
      }),
    placeholderData: keepPreviousData,
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", cfg.resource] });
    qc.invalidateQueries({ queryKey: ["admin", "overview"] });
    qc.invalidateQueries({ queryKey: ["public"] });
    qc.invalidateQueries({ queryKey: ["site"] });
  };

  useEffect(() => {
    if (deepLinkId)
      api<Row>(`/admin/r/${cfg.resource}/${deepLinkId}`)
        .then(setEditing)
        .catch(() => undefined);
  }, [cfg.resource, deepLinkId]);
  const closeEditor = () => {
    setEditing(null);
    if (params.has("edit") || params.has("new")) setParams({}, { replace: true });
  };

  const toggle = useMutation({
    mutationFn: async ({ r, k }: { r: Row; k: string }) => {
      const body = { ...serialize(cfg.fields, initialValues(cfg.fields, r)), [k]: !r[k] };
      return api(`/admin/r/${cfg.resource}/${r.id}`, {
        method: "PUT",
        body,
        query: cfg.allowDuplicateRetry ? { allowDuplicate: 1 } : undefined,
      });
    },
    onSuccess: (_d, v) => {
      toast(v.k === cfg.publishKey ? (v.r[v.k] ? "Unpublished" : "Published") : "Updated");
      refresh();
    },
    onError: (e) => toast(errorMessage(e), "err"),
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => api(`/admin/r/${cfg.resource}/reorder`, { body: { ids } }),
    onSuccess: refresh,
    onError: (e) => toast(errorMessage(e), "err"),
  });
  const move = (i: number, d: number) => {
    const items = q.data?.items ?? [];
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const ids = items.map((x) => x.id as string);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorder.mutate(ids);
  };

  const del = useMutation({
    mutationFn: (r: Row) => api(`/admin/r/${cfg.resource}/${r.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast(`${cfg.singular} deleted`);
      setDeleting(null);
      refresh();
    },
    onError: (e) => toast(errorMessage(e), "err"),
  });

  const canReorder = cfg.sortable && !debounced && !Object.values(filters).some(Boolean) && (q.data?.total ?? 0) <= 50;
  const label = (r: Row) => String(r.title ?? r.name ?? r.position ?? r.label ?? r.qualification ?? "this item");

  return (
    <div>
      <AdminPageHeader
        title={cfg.title}
        intro={cfg.intro}
        actions={
          cfg.allowCreate !== false && (
            <button className="btn btn-primary" onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Add {cfg.singular.toLowerCase()}
            </button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="relative min-w-[14rem] flex-1">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            className="field !pl-9"
            placeholder={`Search ${cfg.title.toLowerCase()}`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {cfg.filters?.map((f) => (
          <label key={f.key}>
            <span className="sr-only">{f.label}</span>
            <select
              className="field !w-auto"
              value={filters[f.key] ?? ""}
              onChange={(e) => {
                setFilters((s) => ({ ...s, [f.key]: e.target.value }));
                setPage(1);
              }}
            >
              <option value="">{f.label}: all</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.data && !q.data.items.length && (
        <Empty
          title={debounced || Object.values(filters).some(Boolean) ? "Nothing matches this search." : `No ${cfg.title.toLowerCase()} yet.`}
        >
          {cfg.allowCreate !== false && !debounced && (
            <button className="btn btn-primary btn-sm mt-3" onClick={() => setEditing("new")}>
              Add the first one
            </button>
          )}
        </Empty>
      )}
      {q.data && q.data.items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line bg-bg">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line bg-surface text-xs text-muted">
              <tr>
                {canReorder && <th className="w-16 px-3 py-2.5 font-semibold">Order</th>}
                {cfg.columns.map((c) => (
                  <th key={c.key} className={`px-3 py-2.5 font-semibold ${c.className ?? ""}`}>
                    {c.label}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {q.data.items.map((r, i) => (
                <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface">
                  {canReorder && (
                    <td className="px-2 py-2">
                      <div className="flex">
                        <button
                          className="btn btn-ghost btn-sm !min-h-7 !px-1"
                          disabled={i === 0 || reorder.isPending}
                          onClick={() => move(i, -1)}
                          aria-label={`Move ${label(r)} up`}
                        >
                          <ArrowUp className="size-4" />
                        </button>
                        <button
                          className="btn btn-ghost btn-sm !min-h-7 !px-1"
                          disabled={i === q.data!.items.length - 1 || reorder.isPending}
                          onClick={() => move(i, 1)}
                          aria-label={`Move ${label(r)} down`}
                        >
                          <ArrowDown className="size-4" />
                        </button>
                      </div>
                    </td>
                  )}
                  {cfg.columns.map((c, ci) => (
                    <td key={c.key} className={`px-3 py-2.5 align-middle ${c.className ?? ""}`}>
                      {ci === 0 ? (
                        <button className="text-left font-semibold hover:text-brand-ink hover:underline" onClick={() => setEditing(r)}>
                          {c.render ? c.render(r) : String(r[c.key] ?? "")}
                        </button>
                      ) : c.render ? (
                        c.render(r)
                      ) : (
                        String(r[c.key] ?? "—")
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-0.5">
                      {cfg.rowActions?.(r, refresh)}
                      {cfg.featureKey && (
                        <button
                          className={`btn btn-ghost btn-sm !px-2 ${r[cfg.featureKey] ? "text-accent" : "text-muted"}`}
                          onClick={() => toggle.mutate({ r, k: cfg.featureKey! })}
                          aria-label={r[cfg.featureKey] ? "Unfeature" : "Feature"}
                          title={r[cfg.featureKey] ? "Featured (click to unfeature)" : "Feature on homepage"}
                        >
                          <Star className="size-4" fill={r[cfg.featureKey] ? "currentColor" : "none"} />
                        </button>
                      )}
                      {cfg.publishKey && (
                        <button
                          className={`btn btn-ghost btn-sm !px-2 ${r[cfg.publishKey] ? "text-ok" : "text-muted"}`}
                          onClick={() => toggle.mutate({ r, k: cfg.publishKey! })}
                          aria-label={r[cfg.publishKey] ? "Unpublish" : "Publish"}
                          title={r[cfg.publishKey] ? "Published (click to unpublish)" : "Draft (click to publish)"}
                        >
                          {r[cfg.publishKey] ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                        </button>
                      )}
                      {cfg.viewPath?.(r) && (
                        <a
                          className="btn btn-ghost btn-sm !px-2"
                          href={cfg.viewPath(r)!}
                          target="_blank"
                          rel="noopener"
                          aria-label="View on site"
                          title="View on site"
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      )}
                      <button
                        className="btn btn-ghost btn-sm !px-2"
                        onClick={() => setEditing(r)}
                        aria-label={`Edit ${label(r)}`}
                        title="Edit"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm !px-2 text-danger"
                        onClick={() => setDeleting(r)}
                        aria-label={`Delete ${label(r)}`}
                        title="Delete"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.data && q.data.total > q.data.pageSize && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span className="text-muted">
            Page {page} of {Math.ceil(q.data.total / q.data.pageSize)}
          </span>
          <button
            className="btn btn-outline btn-sm"
            disabled={page * q.data.pageSize >= q.data.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}

      {editing && (
        <Editor
          cfg={cfg}
          record={editing === "new" ? null : editing}
          onClose={closeEditor}
          onSaved={(r, created) => {
            toast(created ? `${cfg.singular} created` : "Changes saved");
            refresh();
            setEditing(r);
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${cfg.singular.toLowerCase()}?`}
          body={
            <>
              <strong className="text-ink">{label(deleting)}</strong> will be removed from the site. This can't be undone.
            </>
          }
          busy={del.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => del.mutate(deleting)}
        />
      )}
      {toastNode}
    </div>
  );
}

function Editor({
  cfg,
  record,
  onClose,
  onSaved,
}: {
  cfg: ResourceConfig;
  record: Row | null;
  onClose: () => void;
  onSaved: (r: Row, created: boolean) => void;
}) {
  const start = useMemo(() => initialValues(cfg.fields, record ?? cfg.defaults ?? {}), [record, cfg]);
  const [values, setValues] = useState<Row>(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [dup, setDup] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(start);
  // Reset the form when a different record arrives (React's "adjust state during render" pattern).
  const [loadedStart, setLoadedStart] = useState(start);
  if (start !== loadedStart) {
    setLoadedStart(start);
    setValues(start);
  }
  const ref = useDialogFocus<HTMLDivElement>();
  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (!dirty || confirm("Discard unsaved changes?"))) onClose();
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [dirty, onClose]);

  async function save(allowDuplicate = false) {
    setBusy(true);
    setErrors({});
    setFormError(null);
    setDup(null);
    try {
      const body = serialize(cfg.fields, values);
      const saved = record
        ? await api<Row>(`/admin/r/${cfg.resource}/${record.id}`, {
            method: "PUT",
            body,
            query: allowDuplicate ? { allowDuplicate: 1 } : undefined,
          })
        : await api<Row>(`/admin/r/${cfg.resource}`, { body, query: allowDuplicate ? { allowDuplicate: 1 } : undefined });
      onSaved(saved, !record);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && cfg.allowDuplicateRetry) setDup(e.message);
      else {
        setErrors(fieldErrors(e));
        setFormError(errorMessage(e));
      }
    } finally {
      setBusy(false);
    }
  }

  const view = record && cfg.viewPath?.(record);
  return (
    <div ref={ref} className="fixed inset-0 z-50 flex justify-end bg-navy/40" role="dialog" aria-modal="true" aria-labelledby="ed-title">
      <div className="flex h-full w-full max-w-3xl flex-col bg-bg shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3">
          <h2 id="ed-title" className="mr-auto truncate text-lg font-bold">
            {record ? `Edit ${cfg.singular.toLowerCase()}` : `New ${cfg.singular.toLowerCase()}`}
          </h2>
          {view && (
            <a href={view} target="_blank" rel="noopener" className="btn btn-ghost btn-sm">
              <ExternalLink className="size-4" /> View
            </a>
          )}
          <button
            className="btn btn-ghost btn-sm !px-2"
            onClick={() => (!dirty || confirm("Discard unsaved changes?")) && onClose()}
            aria-label="Close editor"
          >
            <X className="size-5" />
          </button>
        </div>
        <form
          className="flex-1 overflow-y-auto p-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          id="resource-form"
        >
          {cfg.editorTop?.({ values, set, record })}
          <FormFields fields={cfg.fields} values={values} onChange={set} errors={errors} />
        </form>
        <div className="border-t border-line px-5 py-3">
          {dup && (
            <div role="alert" className="mb-3 rounded-lg border border-warn/50 bg-warn/10 p-3 text-sm">
              <p className="font-semibold">{dup}</p>
              <p className="text-muted">Check that you're not adding the same credential twice.</p>
              <button className="btn btn-outline btn-sm mt-2" onClick={() => save(true)} disabled={busy}>
                It's different, save anyway
              </button>
            </div>
          )}
          {formError && (
            <p role="alert" className="mb-2 text-sm font-medium text-danger">
              {formError}
            </p>
          )}
          <div className="flex items-center gap-2">
            <button form="resource-form" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : record ? "Save changes" : `Create ${cfg.singular.toLowerCase()}`}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => (!dirty || confirm("Discard unsaved changes?")) && onClose()}>
              {dirty ? "Cancel" : "Close"}
            </button>
            {dirty && <span className="ml-auto text-sm text-muted">Unsaved changes</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
