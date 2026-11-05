import { Award, CalendarDays, FileText, Presentation, Search, User, Users } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EventCard, PostCard } from "../../components/cards";
import { PixelCover } from "../../components/HeroVisual";
import { Empty, ErrorState, Markdown, PageHeader, Spinner } from "../../components/ui";
import { ApiError } from "../../lib/api";
import { fmtDate } from "../../lib/format";
import { usePageMeta, usePublic } from "../../lib/site";
import type { EventItem, Post } from "../../lib/types";
import { NotFound } from "./NotFound";
import { Lightbox, useDebouncedParam } from "./Projects";

export function EventsPage() {
  usePageMeta("Events & Activities");
  const q = usePublic<EventItem[]>(["events"], "/events");
  const upcoming = q.data?.filter((e) => e.status === "upcoming") ?? [];
  const past = q.data?.filter((e) => e.status === "completed") ?? [];
  return (
    <>
      <PageHeader
        title="Events & professional activities"
        intro="Conferences, trainings, workshops and Training of Trainers I've taken part in or led."
      />
      <div className="wrap py-10">
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorState onRetry={() => q.refetch()} />}
        {q.data && !q.data.length && <Empty title="Events will appear here soon." />}
        {upcoming.length > 0 && (
          <section className="mb-12">
            <h2 className="mb-5 text-2xl font-extrabold">Upcoming</h2>
            <div className="grid gap-5 lg:grid-cols-2">
              {upcoming.map((e) => (
                <EventCard key={e.id} e={e} />
              ))}
            </div>
          </section>
        )}
        {past.length > 0 && (
          <section>
            <h2 className="mb-5 text-2xl font-extrabold">Completed</h2>
            <div className="grid gap-5 lg:grid-cols-2">
              {past.map((e) => (
                <EventCard key={e.id} e={e} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

export function EventDetailPage() {
  const { slug = "" } = useParams();
  const q = usePublic<{ event: EventItem; projects: { slug: string; title: string; category: string }[] }>(
    ["event", slug],
    `/events/${slug}`,
  );
  const e = q.data?.event;
  usePageMeta(e?.title, e?.description?.slice(0, 160));
  const [img, setImg] = useState<string | null>(null);
  if (q.isLoading)
    return (
      <div className="wrap">
        <Spinner />
      </div>
    );
  if (q.error instanceof ApiError && q.error.status === 404) return <NotFound />;
  if (q.isError || !e)
    return (
      <div className="wrap py-10">
        <ErrorState onRetry={() => q.refetch()} />
      </div>
    );

  const files = [
    ...e.presentations.map((u) => ({ u, label: "Presentation", Icon: Presentation })),
    ...e.certificates.map((u) => ({ u, label: "Certificate", Icon: Award })),
    ...e.documents.map((u) => ({ u, label: "Document", Icon: FileText })),
  ];

  return (
    <article>
      <header className="border-b border-line bg-surface">
        <div className="wrap py-10 md:py-14">
          <nav aria-label="Breadcrumb" className="text-sm text-muted">
            <Link to="/events" className="hover:text-ink hover:underline">
              Events
            </Link>{" "}
            / {e.category}
          </nav>
          <h1 className="display mt-3 max-w-4xl text-3xl md:text-5xl">{e.title}</h1>
          <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {e.date && (
              <div className="flex gap-2">
                <CalendarDays className="size-5 text-brand-ink" aria-hidden="true" />
                <div>
                  <dt className="text-muted">Date</dt>
                  <dd className="font-medium">
                    {fmtDate(e.date)}
                    {e.endDate && ` – ${fmtDate(e.endDate)}`}
                  </dd>
                </div>
              </div>
            )}
            {e.location && (
              <div className="flex gap-2">
                <Users className="size-5 text-brand-ink" aria-hidden="true" />
                <div>
                  <dt className="text-muted">Location</dt>
                  <dd className="font-medium">{e.location}</dd>
                </div>
              </div>
            )}
            {e.organizer && (
              <div className="flex gap-2">
                <Users className="size-5 text-brand-ink" aria-hidden="true" />
                <div>
                  <dt className="text-muted">Organiser</dt>
                  <dd className="font-medium">{e.organizer}</dd>
                </div>
              </div>
            )}
            {e.role && (
              <div className="flex gap-2">
                <User className="size-5 text-brand-ink" aria-hidden="true" />
                <div>
                  <dt className="text-muted">My role</dt>
                  <dd className="font-medium">{e.role}</dd>
                </div>
              </div>
            )}
          </dl>
        </div>
      </header>
      <div className="wrap py-10">
        {e.images[0] ? (
          <img src={e.images[0]} alt="" className="aspect-[16/8] w-full rounded-2xl object-cover" />
        ) : (
          <div className="aspect-[16/6] overflow-hidden rounded-2xl">
            <PixelCover seed={e.slug} />
          </div>
        )}
        <div className="mt-10 grid gap-12 lg:grid-cols-[2fr_1fr]">
          <Markdown source={e.description} />
          <aside className="space-y-8">
            {files.length > 0 && (
              <div>
                <h2 className="text-lg font-bold">Files</h2>
                <ul className="mt-3 space-y-2">
                  {files.map(({ u, label, Icon }, i) => (
                    <li key={u + i}>
                      <a href={u} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                        <Icon className="size-4" aria-hidden="true" /> {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {q.data!.projects.length > 0 && (
              <div>
                <h2 className="text-lg font-bold">Related projects</h2>
                <ul className="mt-3 space-y-2">
                  {q.data!.projects.map((p) => (
                    <li key={p.slug}>
                      <Link to={`/projects/${p.slug}`} className="link">
                        {p.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
        {e.images.length > 1 && (
          <section className="mt-12">
            <h2 className="text-xl font-bold">Photos</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {e.images.map((g, i) => (
                <button
                  key={g}
                  onClick={() => setImg(g)}
                  className="aspect-square overflow-hidden rounded-lg"
                  aria-label={`Open photo ${i + 1}`}
                >
                  <img src={g} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      {img && <Lightbox src={img} onClose={() => setImg(null)} />}
    </article>
  );
}

type PostsResp = { items: Post[]; total: number; page: number; pageSize: number; categories: { name: string; count: number }[] };

export function BlogPage() {
  usePageMeta("Blog & Insights");
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useDebouncedParam("search");
  const category = params.get("category") ?? "";
  const tag = params.get("tag") ?? "";
  const page = Number(params.get("page") ?? 1);
  const q = usePublic<PostsResp>(["posts"], "/posts", {
    category: category || undefined,
    tag: tag || undefined,
    search: params.get("search") || undefined,
    page,
  });
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "page") next.delete("page");
    setParams(next, { replace: k !== "page" });
  };
  const pages = q.data ? Math.ceil(q.data.total / q.data.pageSize) : 1;

  return (
    <>
      <PageHeader title="Blog & professional insights" intro="Notes on AI engineering, digital health, data and my learning journey." />
      <div className="wrap py-10">
        <label className="relative block max-w-xl">
          <span className="label">Search articles</span>
          <Search className="pointer-events-none absolute bottom-3 left-3 size-5 text-muted" aria-hidden="true" />
          <input type="search" className="field !pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button
            className={`chip !py-1.5 ${!category ? "!border-brand !bg-brand !text-white" : ""}`}
            onClick={() => set("category", "")}
            aria-pressed={!category}
          >
            All
          </button>
          {q.data?.categories.map((c) => (
            <button
              key={c.name}
              className={`chip !py-1.5 ${category === c.name ? "!border-brand !bg-brand !text-white" : ""}`}
              onClick={() => set("category", c.name)}
              aria-pressed={category === c.name}
            >
              {c.name} <span className="opacity-70">{c.count}</span>
            </button>
          ))}
        </div>
        {tag && (
          <p className="mt-4 text-sm">
            Tagged <strong>{tag}</strong>{" "}
            <button className="link" onClick={() => set("tag", "")}>
              Remove tag
            </button>
          </p>
        )}
        <div className="mt-8" aria-live="polite">
          {q.isLoading && <Spinner />}
          {q.isError && <ErrorState onRetry={() => q.refetch()} />}
          {q.data && !q.data.items.length && (
            <Empty title={category || tag || search ? "No articles match this search." : "The first articles are on their way."} />
          )}
          <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {q.data?.items.map((p) => (
              <PostCard key={p.id} p={p} />
            ))}
          </div>
          {pages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Pagination">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>
                Previous
              </button>
              <span className="text-sm text-muted">
                Page {page} of {pages}
              </span>
              <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>
                Next
              </button>
            </nav>
          )}
        </div>
      </div>
    </>
  );
}

export function BlogPostPage() {
  const { slug = "" } = useParams();
  const q = usePublic<{ post: Post; related: Post[] }>(["post", slug], `/posts/${slug}`);
  const p = q.data?.post;
  usePageMeta(p?.seoTitle || p?.title, p?.seoDescription || p?.excerpt);
  const [copied, setCopied] = useState(false);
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

  const url = typeof window !== "undefined" ? window.location.href : "";
  const enc = encodeURIComponent(url);
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: p.title, url });
        return;
      } catch {
        /* user cancelled */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article>
      <header className="wrap max-w-4xl pb-6 pt-12">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link to="/blog" className="hover:text-ink hover:underline">
            Blog
          </Link>{" "}
          /{" "}
          <Link to={`/blog?category=${encodeURIComponent(p.category)}`} className="hover:text-ink hover:underline">
            {p.category}
          </Link>
        </nav>
        <h1 className="display mt-3 text-3xl md:text-5xl">{p.title}</h1>
        <p className="mt-4 flex flex-wrap gap-x-4 text-muted">
          {p.publishedAt && <time dateTime={p.publishedAt}>{fmtDate(p.publishedAt)}</time>}
          <span>{p.readingMinutes} min read</span>
        </p>
      </header>
      {p.coverImage && (
        <div className="wrap max-w-5xl">
          <img src={p.coverImage} alt="" className="aspect-[16/8] w-full rounded-2xl object-cover" />
        </div>
      )}
      <div className="wrap max-w-4xl py-10">
        <Markdown source={p.content} />
        {p.tags.length > 0 && (
          <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
            {p.tags.map((t) => (
              <li key={t}>
                <Link to={`/blog?tag=${encodeURIComponent(t)}`} className="chip hover:border-brand">
                  #{t}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-line pt-6">
          <span className="mr-2 font-semibold">Share</span>
          <a
            className="btn btn-outline btn-sm"
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn
          </a>
          <a
            className="btn btn-outline btn-sm"
            href={`https://twitter.com/intent/tweet?url=${enc}&text=${encodeURIComponent(p.title)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            X
          </a>
          <a
            className="btn btn-outline btn-sm"
            href={`https://wa.me/?text=${encodeURIComponent(`${p.title} ${url}`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <button className="btn btn-outline btn-sm" onClick={share}>
            {copied ? "Link copied" : "Copy link"}
          </button>
        </div>
      </div>
      {q.data!.related.length > 0 && (
        <section className="wrap border-t border-line py-12">
          <h2 className="mb-6 text-2xl font-extrabold">Related articles</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {q.data!.related.map((r) => (
              <PostCard key={r.id} p={r} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
