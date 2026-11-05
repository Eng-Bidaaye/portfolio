import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  FileText,
  Heading2,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  Loader2,
  Plus,
  Quote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { ICON_NAMES, Icon, Markdown } from "../components/ui";
import { api, errorMessage } from "../lib/api";
import { fmtBytes } from "../lib/format";
import type { Media } from "../lib/types";
import { useDialogFocus } from "../lib/useDialogFocus";

export type FieldDef = {
  name: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "markdown"
    | "number"
    | "checkbox"
    | "date"
    | "datetime"
    | "select"
    | "tags"
    | "lines"
    | "media"
    | "mediaList"
    | "relation"
    | "icon"
    | "objectList"
    | "slug";
  hint?: string;
  required?: boolean;
  options?: { value: string; label: string }[] | string[];
  relation?: { resource: string; labelKey: string };
  accept?: "image" | "document" | "any";
  folder?: string;
  fields?: FieldDef[]; // objectList
  newItem?: () => Record<string, unknown>;
  wide?: boolean; // spans full width
  placeholder?: string;
  maxLength?: number;
  showIf?: (v: Record<string, unknown>) => boolean;
};

type Vals = Record<string, unknown>;

function toFormValue(f: FieldDef, v: unknown): unknown {
  if (f.type === "date") return typeof v === "string" && v ? v.slice(0, 10) : "";
  if (f.type === "datetime") {
    if (typeof v !== "string" || !v) return "";
    const d = new Date(v);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  }
  if (f.type === "tags" || f.type === "lines" || f.type === "mediaList" || f.type === "objectList") return Array.isArray(v) ? v : [];
  if (f.type === "checkbox") return Boolean(v);
  if (f.type === "number") return v ?? 0;
  return v ?? "";
}

function fromFormValue(f: FieldDef, v: unknown): unknown {
  if (f.type === "datetime") return v ? new Date(String(v)).toISOString() : null;
  if (f.type === "date") return v ? String(v) : null;
  if (f.type === "number") return v === "" ? 0 : Number(v);
  if (f.type === "objectList" && Array.isArray(v) && f.fields)
    return v.map((item: Vals) => Object.fromEntries(f.fields!.map((sf) => [sf.name, fromFormValue(sf, item[sf.name])])));
  if (
    (f.type === "text" ||
      f.type === "textarea" ||
      f.type === "select" ||
      f.type === "media" ||
      f.type === "relation" ||
      f.type === "slug" ||
      f.type === "icon") &&
    v === ""
  )
    return null;
  return v;
}

export function initialValues(fields: FieldDef[], record?: Vals | null): Vals {
  return Object.fromEntries(fields.map((f) => [f.name, toFormValue(f, record?.[f.name])]));
}
export function serialize(fields: FieldDef[], vals: Vals): Vals {
  return Object.fromEntries(fields.map((f) => [f.name, fromFormValue(f, vals[f.name])]));
}

const opts = (o: FieldDef["options"]) => (o ?? []).map((x) => (typeof x === "string" ? { value: x, label: x } : x));

export function FormFields({
  fields,
  values,
  onChange,
  errors = {},
}: {
  fields: FieldDef[];
  values: Vals;
  onChange: (name: string, v: unknown) => void;
  errors?: Record<string, string>;
}) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {fields
        .filter((f) => !f.showIf || f.showIf(values))
        .map((f) => (
          <div
            key={f.name}
            className={
              f.wide || ["textarea", "markdown", "lines", "mediaList", "objectList", "tags"].includes(f.type) ? "md:col-span-2" : ""
            }
          >
            <FieldInput f={f} value={values[f.name]} onChange={(v) => onChange(f.name, v)} error={errors[f.name]} />
          </div>
        ))}
    </div>
  );
}

function Wrap({ f, error, children, htmlFor }: { f: FieldDef; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      {f.type !== "checkbox" && (
        <label className="label" htmlFor={htmlFor}>
          {f.label}
          {f.required && <span className="text-danger"> *</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1 text-sm font-medium text-danger">{error}</p> : f.hint && <p className="hint">{f.hint}</p>}
    </div>
  );
}

function FieldInput({ f, value, onChange, error }: { f: FieldDef; value: unknown; onChange: (v: unknown) => void; error?: string }) {
  const id = `f-${f.name}`;
  const inv = error ? { "aria-invalid": true as const } : {};
  switch (f.type) {
    case "text":
    case "slug":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <input
            id={id}
            className="field"
            value={String(value ?? "")}
            onChange={(e) => onChange(f.type === "slug" ? e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") : e.target.value)}
            placeholder={f.placeholder}
            maxLength={f.maxLength}
            {...inv}
          />
        </Wrap>
      );
    case "number":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <input id={id} type="number" className="field" value={String(value ?? 0)} onChange={(e) => onChange(e.target.value)} {...inv} />
        </Wrap>
      );
    case "date":
    case "datetime":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <input
            id={id}
            type={f.type === "date" ? "date" : "datetime-local"}
            className="field"
            value={String(value ?? "")}
            onChange={(e) => onChange(e.target.value)}
            {...inv}
          />
        </Wrap>
      );
    case "textarea":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <textarea
            id={id}
            rows={4}
            className="field"
            value={String(value ?? "")}
            onChange={(e) => onChange(e.target.value)}
            placeholder={f.placeholder}
            maxLength={f.maxLength}
            {...inv}
          />
        </Wrap>
      );
    case "markdown":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <MarkdownEditor id={id} value={String(value ?? "")} onChange={onChange} />
        </Wrap>
      );
    case "checkbox":
      return (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2">
          <input
            type="checkbox"
            className="size-5 accent-[var(--brand)]"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>
            <span className="font-medium">{f.label}</span>
            {f.hint && <span className="block text-sm text-muted">{f.hint}</span>}
          </span>
        </label>
      );
    case "select":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <select id={id} className="field" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} {...inv}>
            {!f.required && <option value="">None</option>}
            {f.required && !value && (
              <option value="" disabled>
                Choose…
              </option>
            )}
            {opts(f.options).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Wrap>
      );
    case "icon":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <div className="flex items-center gap-2">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-2 text-brand-ink">
              <Icon name={String(value || "")} />
            </span>
            <select id={id} className="field" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
              <option value="">Default</option>
              {ICON_NAMES.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </div>
        </Wrap>
      );
    case "relation":
      return <RelationSelect f={f} value={String(value ?? "")} onChange={onChange} error={error} />;
    case "tags":
      return (
        <Wrap f={f} error={error}>
          <TagInput value={(value as string[]) ?? []} onChange={onChange} placeholder={f.placeholder} />
        </Wrap>
      );
    case "lines":
      return (
        <Wrap f={f} error={error} htmlFor={id}>
          <LinesInput id={id} value={(value as string[]) ?? []} onChange={onChange} />
        </Wrap>
      );
    case "media":
      return (
        <Wrap f={f} error={error}>
          <MediaField value={(value as string) || ""} onChange={onChange} accept={f.accept ?? "image"} folder={f.folder} />
        </Wrap>
      );
    case "mediaList":
      return (
        <Wrap f={f} error={error}>
          <MediaListField value={(value as string[]) ?? []} onChange={onChange} accept={f.accept ?? "image"} folder={f.folder} />
        </Wrap>
      );
    case "objectList":
      return (
        <Wrap f={f} error={error}>
          <ObjectList f={f} value={(value as Vals[]) ?? []} onChange={onChange} />
        </Wrap>
      );
  }
}

function RelationSelect({ f, value, onChange, error }: { f: FieldDef; value: string; onChange: (v: unknown) => void; error?: string }) {
  const q = useQuery({
    queryKey: ["admin", f.relation!.resource, "options"],
    queryFn: () => api<{ items: Vals[] }>(`/admin/r/${f.relation!.resource}`, { query: { pageSize: 200 } }),
  });
  return (
    <Wrap f={f} error={error} htmlFor={`f-${f.name}`}>
      <select id={`f-${f.name}`} className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error}>
        <option value="">{f.required ? "Choose…" : "None"}</option>
        {q.data?.items.map((it) => (
          <option key={String(it.id)} value={String(it.id)}>
            {String(it[f.relation!.labelKey])}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

function TagInput({
  value,
  onChange,
  placeholder = "Type and press Enter",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.includes(p)) next.push(p);
    onChange(next);
    setDraft("");
  };
  return (
    <div className="field flex !h-auto flex-wrap items-center gap-1.5 !py-1.5">
      {value.map((t) => (
        <span key={t} className="chip !py-0.5">
          {t}
          <button
            type="button"
            onClick={() => onChange(value.filter((x) => x !== t))}
            aria-label={`Remove ${t}`}
            className="text-muted hover:text-danger"
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        className="min-w-[8rem] flex-1 bg-transparent py-1 outline-none"
        value={draft}
        placeholder={value.length ? "" : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === ",") && draft.trim()) {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft.trim() && add(draft)}
      />
    </div>
  );
}

function LinesInput({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join("\n"));
  return (
    <>
      <textarea
        id={id}
        rows={Math.min(10, Math.max(3, value.length + 1))}
        className="field"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(
            e.target.value
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean),
          );
        }}
      />
      <p className="hint">One item per line.</p>
    </>
  );
}

function ObjectList({ f, value, onChange }: { f: FieldDef; value: Vals[]; onChange: (v: Vals[]) => void }) {
  const sub = f.fields ?? [];
  const set = (i: number, k: string, v: unknown) => onChange(value.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {value.map((item, i) => (
        <div key={i} className="rounded-xl border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-muted">Item {i + 1}</span>
            <div className="flex gap-1">
              <button
                type="button"
                className="btn btn-ghost btn-sm !px-2"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label="Move up"
              >
                <ArrowUp className="size-4" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm !px-2"
                onClick={() => move(i, 1)}
                disabled={i === value.length - 1}
                aria-label="Move down"
              >
                <ArrowDown className="size-4" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm !px-2 text-danger"
                onClick={() => onChange(value.filter((_, n) => n !== i))}
                aria-label="Remove item"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sub.map((sf) => (
              <div key={sf.name} className={sf.wide || ["textarea", "tags", "lines"].includes(sf.type) ? "md:col-span-2" : ""}>
                <FieldInput
                  f={{ ...sf, name: `${f.name}-${i}-${sf.name}` }}
                  value={toFormValue(sf, item[sf.name])}
                  onChange={(v) => set(i, sf.name, v)}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => onChange([...value, f.newItem?.() ?? Object.fromEntries(sub.map((s) => [s.name, toFormValue(s, undefined)]))])}
      >
        <Plus className="size-4" /> Add item
      </button>
    </div>
  );
}

const MARKDOWN_TOOLS = [
  { label: "Heading", Icon: Heading2 },
  { label: "Bold", Icon: Bold },
  { label: "Italic", Icon: Italic },
  { label: "Link", Icon: LinkIcon },
  { label: "Bulleted list", Icon: List },
  { label: "Quote", Icon: Quote },
  { label: "Insert image", Icon: ImagePlus },
];

function MarkdownEditor({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [picker, setPicker] = useState(false);
  const wrap = (before: string, after = before, placeholder = "text") => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  };
  const line = (prefix: string) => {
    const el = ref.current;
    if (!el) return;
    const s = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    onChange(value.slice(0, s) + prefix + value.slice(s));
    requestAnimationFrame(() => el.focus());
  };
  const runTool = (label: string) => {
    if (label === "Heading") line("## ");
    else if (label === "Bold") wrap("**");
    else if (label === "Italic") wrap("_");
    else if (label === "Link") wrap("[", "](https://)", "link text");
    else if (label === "Bulleted list") line("- ");
    else if (label === "Quote") line("> ");
    else setPicker(true);
  };
  return (
    <div className="overflow-hidden rounded-lg border-[1.5px] border-line focus-within:border-brand">
      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5">
        <div className="mr-2 flex rounded-md bg-surface-2 p-0.5 text-sm">
          {(["write", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`rounded px-2.5 py-1 capitalize ${tab === t ? "bg-bg font-semibold shadow-sm" : "text-muted"}`}
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "write" &&
          MARKDOWN_TOOLS.map((t) => (
            <button
              key={t.label}
              type="button"
              className="btn btn-ghost btn-sm !min-h-8 !px-2"
              onClick={() => runTool(t.label)}
              title={t.label}
              aria-label={t.label}
            >
              <t.Icon className="size-4" />
            </button>
          ))}
      </div>
      {tab === "write" ? (
        <textarea
          id={id}
          ref={ref}
          rows={16}
          className="block w-full resize-y bg-bg p-3 font-mono text-sm outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div className="min-h-[20rem] bg-bg p-4">
          {value.trim() ? <Markdown source={value} /> : <p className="text-muted">Nothing to preview yet.</p>}
        </div>
      )}
      {picker && (
        <MediaPicker
          accept="image"
          folder="blog"
          onClose={() => setPicker(false)}
          onPick={(m) => {
            setPicker(false);
            wrap("![", `](${m.url})`, m.altText || "image description");
          }}
        />
      )}
    </div>
  );
}

const isImage = (u: string) => /\.(png|jpe?g|webp|gif)$/i.test(u);

function MediaThumb({ url }: { url: string }) {
  return isImage(url) ? (
    <img src={url} alt="" className="h-full w-full object-cover" />
  ) : (
    <div className="grid h-full w-full place-items-center bg-surface-2 text-muted">
      <FileText className="size-7" />
    </div>
  );
}

function MediaField({
  value,
  onChange,
  accept,
  folder,
}: {
  value: string;
  onChange: (v: string) => void;
  accept: "image" | "document" | "any";
  folder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <div className="size-20 shrink-0 overflow-hidden rounded-lg border border-line">
        {value ? <MediaThumb url={value} /> : <div className="h-full w-full bg-surface" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>
          {value ? "Change" : "Choose or upload"}
        </button>
        {value && (
          <>
            <a href={value} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
              Open
            </a>
            <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => onChange("")}>
              Remove
            </button>
          </>
        )}
      </div>
      {open && (
        <MediaPicker
          accept={accept}
          folder={folder}
          onClose={() => setOpen(false)}
          onPick={(m) => {
            onChange(m.url);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function MediaListField({
  value,
  onChange,
  accept,
  folder,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  accept: "image" | "document" | "any";
  folder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {value.map((u, i) => (
          <div key={u} className="group relative size-24 overflow-hidden rounded-lg border border-line">
            <MediaThumb url={u} />
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-navy/70 p-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                className="text-white disabled:opacity-40"
                disabled={i === 0}
                onClick={() => {
                  const n = [...value];
                  [n[i - 1], n[i]] = [n[i], n[i - 1]];
                  onChange(n);
                }}
                aria-label="Move left"
              >
                <ArrowUp className="size-4 -rotate-90" />
              </button>
              <button type="button" className="text-white" onClick={() => onChange(value.filter((x) => x !== u))} aria-label="Remove">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-24 place-items-center rounded-lg border-[1.5px] border-dashed border-line text-muted hover:border-brand hover:text-brand-ink"
          aria-label="Add file"
        >
          <Plus className="size-6" />
        </button>
      </div>
      {open && (
        <MediaPicker
          accept={accept}
          folder={folder}
          multiple
          onClose={() => setOpen(false)}
          onPick={(m) => {
            if (!value.includes(m.url)) onChange([...value, m.url]);
          }}
        />
      )}
    </div>
  );
}

export function UploadButton({
  folder = "general",
  onUploaded,
  accept = "any",
  label = "Upload files",
}: {
  folder?: string;
  onUploaded: (m: Media[]) => void;
  accept?: "image" | "document" | "any";
  label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const qc = useQueryClient();
  const acceptAttr =
    accept === "image"
      ? "image/png,image/jpeg,image/webp,image/gif"
      : accept === "document"
        ? ".pdf,.docx"
        : "image/png,image/jpeg,image/webp,image/gif,.pdf,.docx";
  return (
    <div>
      <input
        ref={ref}
        type="file"
        multiple
        accept={acceptAttr}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          if (!files.length) return;
          const fd = new FormData();
          fd.set("folder", folder);
          files.forEach((f) => fd.append("files", f));
          setBusy(true);
          setErr(null);
          try {
            const saved = await api<Media[]>("/admin/media", { body: fd });
            qc.invalidateQueries({ queryKey: ["admin", "media"] });
            onUploaded(saved);
          } catch (x) {
            setErr(errorMessage(x));
          } finally {
            setBusy(false);
            e.target.value = "";
          }
        }}
      />
      <button type="button" className="btn btn-primary btn-sm" onClick={() => ref.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} {busy ? "Uploading…" : label}
      </button>
      {err && <p className="mt-1 text-sm text-danger">{err}</p>}
    </div>
  );
}

function MediaPicker({
  onPick,
  onClose,
  accept = "image",
  folder,
  multiple = false,
}: {
  onPick: (m: Media) => void;
  onClose: () => void;
  accept?: "image" | "document" | "any";
  folder?: string;
  multiple?: boolean;
}) {
  const [search, setSearch] = useState("");
  const type = accept === "image" ? "image" : accept === "document" ? "document" : undefined;
  const q = useQuery({
    queryKey: ["admin", "media", type, search],
    queryFn: () => api<Media[]>("/admin/media", { query: { type, search } }),
  });
  const [picked, setPicked] = useState<string[]>([]);
  const ref = useDialogFocus<HTMLDivElement>(onClose);
  return (
    <div
      ref={ref}
      className="fixed inset-0 z-[60] grid place-items-center bg-navy/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Media library"
    >
      <button type="button" tabIndex={-1} aria-label="Close media library" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-bg shadow-2xl">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <h2 className="mr-auto text-lg font-bold">Media library</h2>
          <input
            type="search"
            className="field !min-h-9 !w-48 !py-1.5"
            placeholder="Search files"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search files"
          />
          <UploadButton folder={folder} accept={accept} onUploaded={(m) => (multiple ? m.forEach(onPick) : onPick(m[0]))} label="Upload" />
          <button className="btn btn-ghost btn-sm !px-2" onClick={onClose} aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          {q.isLoading && <p className="text-muted">Loading…</p>}
          {q.data && !q.data.length && <p className="py-10 text-center text-muted">No files yet. Upload one to get started.</p>}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {q.data?.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(m);
                    if (multiple) setPicked((p) => [...p, m.id]);
                  }}
                  className={`block w-full overflow-hidden rounded-lg border-2 text-left ${picked.includes(m.id) ? "border-accent" : "border-line hover:border-brand"}`}
                >
                  <div className="aspect-square">
                    <MediaThumb url={m.url} />
                  </div>
                  <div className="p-1.5 text-xs">
                    <p className="truncate font-medium">{m.originalName}</p>
                    <p className="text-muted">{fmtBytes(m.size)}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {multiple && (
          <div className="border-t border-line p-3 text-right">
            <button className="btn btn-primary btn-sm" onClick={onClose}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
