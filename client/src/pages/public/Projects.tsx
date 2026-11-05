import { CalendarDays, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ProjectCard, RepoLinks } from "../../components/cards";
import { PixelCover } from "../../components/HeroVisual";
import { Empty, ErrorState, PageHeader, Spinner } from "../../components/ui";
import { ApiError } from "../../lib/api";
import { fmtMonth, STATUS_LABEL } from "../../lib/format";
import { usePageMeta, usePublic } from "../../lib/site";
import { useDialogFocus } from "../../lib/useDialogFocus";
import type { Project } from "../../lib/types";
import { NotFound } from "./NotFound";

type ListResp = { items: Project[]; categories: { name: string; count: number }[] };

/** Debounced search input bound to a URL param, so filtered views are shareable. */
export function useDebouncedParam(name: string, delay = 300) {
  const [params, setParams] = useSearchParams();
  const [value, setValue] = useState(params.get(name) ?? "");
  const fromUrl = params.get(name) ?? "";
  // Keep the input in sync when the URL changes elsewhere (e.g. "Clear filters", back button).
  const [syncedUrl, setSyncedUrl] = useState(fromUrl);
  if (fromUrl !== syncedUrl) {
    setSyncedUrl(fromUrl);
    setValue(fromUrl);
  }
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (value) next.set(name, value);
      else next.delete(name);
      if (next.toString() !== params.toString()) setParams(next, { replace: true });
    }, delay);
    return () => clearTimeout(t);
  }, [value, name, delay, params, setParams]);
  return [value, setValue] as const;
}

export function ProjectsPage() {
  usePageMeta("Projects");
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useDebouncedParam("search");
  const category = params.get("category") ?? "";
  const sort = params.get("sort") ?? "featured";
  const q = usePublic<ListResp>(["projects"], "/projects", {
    category: category || undefined,
    search: params.get("search") || undefined,
    sort,
  });
  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Projects"
        intro="Real work across AI engineering, digital health, data and infrastructure. In-progress work is labelled as such."
      />
      <div className="wrap py-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <label className="relative flex-1">
            <span className="label">Search projects</span>
            <Search className="pointer-events-none absolute bottom-3 left-3 size-5 text-muted" aria-hidden="true" />
            <input
              type="search"
              className="field !pl-10"
              placeholder="Try “DHIS2” or “Python”"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="lg:w-56">
            <span className="label">Sort by</span>
            <select className="field" value={sort} onChange={(e) => setParam("sort", e.target.value)}>
              <option value="featured">Featured first</option>
              <option value="recent">Most recent</option>
              <option value="oldest">Oldest</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button
            className={`chip !py-1.5 ${!category ? "!border-brand !bg-brand !text-white" : ""}`}
            onClick={() => setParam("category", "")}
            aria-pressed={!category}
          >
            All
          </button>
          {q.data?.categories.map((c) => (
            <button
              key={c.name}
              className={`chip !py-1.5 ${category === c.name ? "!border-brand !bg-brand !text-white" : ""}`}
              onClick={() => setParam("category", c.name)}
              aria-pressed={category === c.name}
            >
              {c.name} <span className="opacity-70">{c.count}</span>
            </button>
          ))}
        </div>

        <div className="mt-8" aria-live="polite">
          {q.isLoading && <Spinner />}
          {q.isError && <ErrorState onRetry={() => q.refetch()} />}
          {q.data && !q.data.items.length && (
            <Empty title="No projects match these filters.">
              <button className="link" onClick={() => setParams({}, { replace: true })}>
                Clear filters
              </button>
            </Empty>
          )}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {q.data?.items.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function ProjectDetailPage() {
  const { slug = "" } = useParams();
  const q = usePublic<{ project: Project; related: Project[]; experience: { id: string; position: string; organization: string }[] }>(
    ["project", slug],
    `/projects/${slug}`,
  );
  const p = q.data?.project;
  usePageMeta(p?.title, p?.summary);
  const [img, setImg] = useState<string | null>(null);

  if (q.isLoading)
    return (
      <div className="wrap">
        <Spinner />
      </div>
    );
  if (q.error instanceof ApiError && q.error.status === 404) return <NotFound />;
  if (q.isError || !p)
    return (
      <div className="wrap py-10">
        <ErrorState onRetry={() => q.refetch()} />
      </div>
    );

  const block = (title: string, body?: string | null) =>
    body ? (
      <section className="mt-10">
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-3 max-w-3xl whitespace-pre-line text-[1.05rem] leading-relaxed">{body}</p>
      </section>
    ) : null;

  return (
    <article>
      <header className="border-b border-line bg-surface">
        <div className="wrap py-10 md:py-14">
          <nav aria-label="Breadcrumb" className="text-sm text-muted">
            <Link to="/projects" className="hover:text-ink hover:underline">
              Projects
            </Link>{" "}
            / <span>{p.category}</span>
          </nav>
          <h1 className="display mt-3 max-w-4xl text-[1.75rem] [overflow-wrap:anywhere] sm:text-3xl md:text-5xl">{p.title}</h1>
          <p className="mt-4 max-w-3xl text-lg text-muted">{p.summary}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <span className="chip">{STATUS_LABEL[p.status]}</span>
            {p.projectDate && (
              <span className="inline-flex items-center gap-1 text-muted">
                <CalendarDays className="size-4" aria-hidden="true" />
                {fmtMonth(p.projectDate)}
              </span>
            )}
          </div>
          <div className="mt-6">
            <RepoLinks p={p} />
          </div>
        </div>
      </header>

      <div className="wrap grid gap-12 py-10 lg:grid-cols-[2fr_1fr]">
        <div>
          <div className={`${p.coverImage ? "aspect-[16/9]" : "aspect-[16/5]"} overflow-hidden rounded-2xl border border-line`}>
            {p.coverImage ? (
              <img src={p.coverImage} alt={`${p.title} cover`} className="h-full w-full object-cover" />
            ) : (
              <PixelCover seed={p.slug} />
            )}
          </div>
          {block("The problem", p.problem)}
          {block("The solution", p.solution)}
          {block("My contribution", p.contribution)}
          {p.features.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-bold">Main features</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-brand">
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </section>
          )}
          {block("Results & outcomes", p.outcomes)}
          {p.gallery.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-bold">Gallery</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                {p.gallery.map((g, i) => (
                  <button
                    key={g}
                    onClick={() => setImg(g)}
                    className="aspect-[4/3] overflow-hidden rounded-lg border border-line"
                    aria-label={`Open image ${i + 1}`}
                  >
                    <img src={g} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
          {p.technologies.length > 0 && (
            <div>
              <h2 className="text-lg font-bold">Technologies</h2>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {p.technologies.map((t) => (
                  <li key={t} className="chip">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {q.data!.experience.length > 0 && (
            <div>
              <h2 className="text-lg font-bold">Part of my role as</h2>
              <ul className="mt-3 space-y-2">
                {q.data!.experience.map((e) => (
                  <li key={e.id}>
                    <Link to="/experience" className="link">
                      {e.position}
                    </Link>
                    <span className="block text-sm text-muted">{e.organization}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-2xl bg-surface p-5">
            <p className="font-semibold">Need something similar?</p>
            <Link to={`/hire?project=${encodeURIComponent(p.title)}`} className="btn btn-primary btn-sm mt-3">
              Discuss a project
            </Link>
          </div>
        </aside>
      </div>

      {q.data!.related.length > 0 && (
        <section className="wrap border-t border-line py-12">
          <h2 className="mb-6 text-2xl font-extrabold">Related projects</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {q.data!.related.map((r) => (
              <ProjectCard key={r.id} p={r} />
            ))}
          </div>
        </section>
      )}

      {img && <Lightbox src={img} onClose={() => setImg(null)} />}
    </article>
  );
}

export function Lightbox({ src, onClose, pdf = false, title }: { src: string; onClose: () => void; pdf?: boolean; title?: string }) {
  const ref = useDialogFocus<HTMLDivElement>(onClose);
  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 grid place-items-center bg-navy/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? "Preview"}
    >
      <button type="button" tabIndex={-1} aria-label="Close preview" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative flex max-h-full w-full max-w-5xl flex-col">
        <div className="mb-2 flex items-center justify-between gap-3 text-white">
          <span className="truncate font-semibold">{title}</span>
          <div className="flex gap-2">
            <a href={src} target="_blank" rel="noopener noreferrer" className="btn btn-sm border border-white/30 text-white">
              Open in new tab
            </a>
            <button className="btn btn-sm bg-white text-navy" onClick={onClose} data-autofocus>
              Close
            </button>
          </div>
        </div>
        {pdf ? (
          <iframe src={src} title={title ?? "PDF preview"} className="h-[80vh] w-full rounded-lg bg-white" />
        ) : (
          <img src={src} alt={title ?? ""} className="max-h-[82vh] w-full rounded-lg object-contain" />
        )}
      </div>
    </div>
  );
}
