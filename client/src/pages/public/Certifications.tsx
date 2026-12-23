import { Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CertificateCard } from "../../components/cards";
import { Empty, ErrorState, PageHeader, Spinner } from "../../components/ui";
import { usePageMeta, usePublic } from "../../lib/site";
import type { Certificate } from "../../lib/types";
import { Lightbox, useDebouncedParam } from "./Projects";

type Resp = { items: Certificate[]; categories: { name: string; slug: string; count: number }[] };

export function CertificationsPage() {
  usePageMeta("Certifications");
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useDebouncedParam("search");
  const category = params.get("category") ?? "";
  const q = usePublic<Resp>(["certificates"], "/certificates", {
    category: category || undefined,
    search: params.get("search") || undefined,
  });
  const [preview, setPreview] = useState<Certificate | null>(null);
  const setCat = (slug: string) => {
    const next = new URLSearchParams(params);
    if (slug) next.set("category", slug);
    else next.delete("category");
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Certifications & achievements"
        intro="Each credential links to the issuer's own page wherever one exists. A certificate is marked Verified only after I have checked it, not because a link is present."
      />
      <div className="wrap py-10">
        <label className="relative block max-w-xl">
          <span className="label">Search by title, issuer or platform</span>
          <Search className="pointer-events-none absolute bottom-3 left-3 size-5 text-muted" aria-hidden="true" />
          <input
            type="search"
            className="field !pl-10"
            placeholder="Try “Coursera” or “Python”"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {/* A lone "All" chip is noise; show filters once there are categories to filter by. */}
        {q.data?.categories.some((c) => c.count > 0) && (
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            <button
              className={`chip !py-1.5 ${!category ? "!border-brand !bg-brand !text-white" : ""}`}
              onClick={() => setCat("")}
              aria-pressed={!category}
            >
              All
            </button>
            {q.data?.categories
              .filter((c) => c.count > 0)
              .map((c) => (
                <button
                  key={c.slug}
                  className={`chip !py-1.5 ${category === c.slug ? "!border-brand !bg-brand !text-white" : ""}`}
                  onClick={() => setCat(c.slug)}
                  aria-pressed={category === c.slug}
                >
                  {c.name} <span className="opacity-70">{c.count}</span>
                </button>
              ))}
          </div>
        )}
        <div className="mt-8" aria-live="polite">
          {q.isLoading && <Spinner />}
          {q.isError && <ErrorState onRetry={() => q.refetch()} />}
          {q.data && !q.data.items.length && (
            <Empty title={category || search ? "No certificates match this search." : "Certificates are being added."}>
              {category || search ? (
                <button className="link" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </button>
              ) : (
                "Check back soon."
              )}
            </Empty>
          )}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {q.data?.items.map((c) => (
              <CertificateCard key={c.id} c={c} onPreview={setPreview} />
            ))}
          </div>
        </div>
      </div>
      {preview && (
        <Lightbox
          src={(preview.certificatePdf && !preview.certificateImage ? preview.certificatePdf : preview.certificateImage) ?? ""}
          pdf={!!preview.certificatePdf && !preview.certificateImage}
          title={preview.title}
          onClose={() => setPreview(null)}
        />
      )}
    </>
  );
}
