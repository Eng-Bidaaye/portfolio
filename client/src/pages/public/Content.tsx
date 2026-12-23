import { Download, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { ServiceCard, Timeline } from "../../components/cards";
import { Empty, ErrorState, Icon, Markdown, PageHeader, Spinner } from "../../components/ui";
import { fmtRange } from "../../lib/format";
import { usePageMeta, usePublic, useSite } from "../../lib/site";
import type { About as AboutT, Education as EducationT, Experience as ExperienceT, Service, SkillCategory } from "../../lib/types";
import { Pillars } from "./Home";

function Status({ q }: { q: { isLoading: boolean; isError: boolean; refetch: () => unknown } }) {
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return null;
}

export function AboutPage() {
  usePageMeta("About");
  const { data: site } = useSite();
  const about = usePublic<AboutT | null>(["about"], "/about");
  const a = about.data;
  const p = site?.profile;
  return (
    <>
      <PageHeader title="About me" intro={p?.headline} />
      <div className="wrap py-12">
        <Status q={about} />
        {a && (
          <div className="grid gap-12 lg:grid-cols-[2fr_1fr]">
            <div>
              <Markdown source={a.biography} />
              {a.careerJourney && (
                <>
                  <h2 className="mt-12 text-2xl font-extrabold">Career journey</h2>
                  <Markdown source={a.careerJourney} className="prose-bid mt-4" />
                </>
              )}
              {site?.pillars?.items?.length ? (
                <>
                  <h2 className="mb-6 mt-14 text-2xl font-extrabold">Three connected pillars</h2>
                  <Pillars items={site.pillars.items} />
                </>
              ) : null}
              {a.currentLearning.length > 0 && (
                <>
                  <h2 className="mt-14 text-2xl font-extrabold">Current learning journey</h2>
                  <p className="mt-2 text-muted">What I'm actively learning, kept separate from professional experience.</p>
                  <ol className="mt-6 space-y-3">
                    {a.currentLearning.map((l, i) => (
                      <li key={l.title} className="flex gap-4 rounded-xl border border-line p-4">
                        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 font-display text-sm font-bold">
                          {i + 1}
                        </span>
                        <div>
                          <p className="font-semibold">
                            {l.title}
                            {l.status && (
                              <span
                                className={`ml-2 rounded-sm px-1.5 py-0.5 text-xs font-semibold ${/progress/i.test(l.status) ? "bg-accent/15" : "bg-surface-2 text-ink"}`}
                              >
                                {l.status}
                              </span>
                            )}
                          </p>
                          {l.note && <p className="text-sm text-muted">{l.note}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {a.ambitions && (
                <>
                  <h2 className="mt-14 text-2xl font-extrabold">Where I'm going</h2>
                  <Markdown source={a.ambitions} className="prose-bid mt-4" />
                </>
              )}
            </div>
            <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
              {p?.photoUrl && (
                <img src={p.photoUrl} alt={p.fullName} className="aspect-square w-full rounded-[22%] object-cover" loading="lazy" />
              )}
              {site?.cv && (
                <a href="/api/public/cv" className="btn btn-primary w-full">
                  <Download className="size-4" aria-hidden="true" /> Download my CV
                </a>
              )}
              {a.technicalInterests.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold">Technical interests</h2>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {a.technicalInterests.map((t) => (
                      <li key={t} className="chip">
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {a.objectives.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold">Career objectives</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-accent">
                    {a.objectives.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </div>
              )}
              {a.values.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold">What I value</h2>
                  <dl className="mt-3 space-y-3">
                    {a.values.map((v) => (
                      <div key={v.title}>
                        <dt className="font-semibold">{v.title}</dt>
                        {v.description && <dd className="text-sm text-muted">{v.description}</dd>}
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </aside>
          </div>
        )}
        <section id="privacy" className="mt-16 max-w-3xl scroll-mt-24 rounded-2xl bg-surface p-6">
          <h2 className="text-lg font-bold">Privacy on this site</h2>
          <p className="mt-2 text-muted">
            Visits are counted without cookies or third-party tracking scripts. Visit statistics use an anonymous ID that changes every day,
            and IP addresses are not stored with them. If your browser sends "Do Not Track", your visit isn't counted. When you send a
            message through a form, it is stored with your IP address to help block abuse, and only used to reply to you.
          </p>
        </section>
      </div>
    </>
  );
}

export function ExperiencePage() {
  usePageMeta("Professional Experience");
  const q = usePublic<ExperienceT[]>(["experience"], "/experience");
  return (
    <>
      <PageHeader title="Professional experience" intro="Roles, responsibilities and the work behind them." />
      <div className="wrap py-12">
        <Status q={q} />
        <h2 className="sr-only">Roles</h2>
        {q.data && (q.data.length ? <Timeline items={q.data} /> : <Empty title="Experience will appear here soon." />)}
      </div>
    </>
  );
}

export function SkillsPage() {
  usePageMeta("Skills & Technology");
  const q = usePublic<SkillCategory[]>(["skills"], "/skills");
  return (
    <>
      <PageHeader
        title="Skills & technology stack"
        intro='Tools I use in my work, with what I am still learning marked "Learning". No made-up percentages.'
      />
      <div className="wrap py-12">
        <Status q={q} />
        <div className="grid gap-6 md:grid-cols-2">
          {q.data?.map((c) => (
            <section key={c.id} className="rounded-2xl border border-line p-6">
              <h2 className="flex items-center gap-2.5 text-xl font-bold">
                <span className="grid size-10 place-items-center rounded-lg bg-brand/10 text-brand-ink">
                  <Icon name={c.icon} />
                </span>
                {c.name}
              </h2>
              {c.description && <p className="mt-2 text-muted">{c.description}</p>}
              <ul className="mt-4 flex flex-wrap gap-2">
                {c.skills.map((s) => (
                  <li key={s.id} className="chip !py-1" title={s.description ?? undefined}>
                    {s.name}
                    {s.label && (
                      <span
                        className={`rounded-sm px-1 text-[0.7rem] font-semibold ${s.label === "Learning" ? "bg-accent/20" : "bg-brand/15"}`}
                      >
                        {s.label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

export function EducationPage() {
  usePageMeta("Education");
  const q = usePublic<EducationT[]>(["education"], "/education");
  return (
    <>
      <PageHeader title="Education" intro="Formal qualifications and ongoing study." />
      <div className="wrap py-12">
        <Status q={q} />
        {q.data && !q.data.length && <Empty title="Education records will appear here soon." />}
        <ol className="space-y-6">
          {q.data?.map((e) => (
            <li key={e.id} className="rounded-2xl border border-line p-6 md:p-8">
              <p className="text-sm font-medium text-muted">
                {e.isCurrent ? `${fmtRange(e.startDate, null) ?? ""} In progress`.trim() : fmtRange(e.startDate, e.endDate)}
              </p>
              <h2 className="mt-1 text-xl font-bold md:text-2xl">{e.qualification}</h2>
              <p className="text-lg text-brand-ink">{e.institution}</p>
              <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
                {e.field && (
                  <div>
                    <dt className="inline text-muted">Field: </dt>
                    <dd className="inline">{e.field}</dd>
                  </div>
                )}
                {e.specialization && (
                  <div>
                    <dt className="inline text-muted">Specialisation: </dt>
                    <dd className="inline">{e.specialization}</dd>
                  </div>
                )}
              </dl>
              {e.description && <p className="mt-4 max-w-3xl">{e.description}</p>}
              {e.courses.length > 0 && (
                <>
                  <h3 className="mt-5 text-sm font-bold">Relevant courses</h3>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {e.courses.map((c) => (
                      <li key={c} className="chip">
                        {c}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {e.documents.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {e.documents.map((d, i) => (
                    <li key={d}>
                      <a href={d} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                        <FileText className="size-4" aria-hidden="true" /> Supporting document {e.documents.length > 1 ? i + 1 : ""}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

export function ServicesPage() {
  usePageMeta("Services");
  const q = usePublic<Service[]>(["services"], "/services");
  const offered = q.data?.filter((s) => s.availability === "offered") ?? [];
  const developing = q.data?.filter((s) => s.availability === "developing") ?? [];
  return (
    <>
      <PageHeader title="Services" intro="What I can deliver today, and capabilities I'm actively building." />
      <div className="wrap py-12">
        <Status q={q} />
        {offered.length > 0 && (
          <>
            <h2 className="text-2xl font-extrabold">Offered now</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {offered.map((s) => (
                <ServiceCard key={s.id} s={s} detailed />
              ))}
            </div>
          </>
        )}
        {developing.length > 0 && (
          <>
            <h2 className="mt-14 text-2xl font-extrabold">Developing capabilities</h2>
            <p className="mt-2 max-w-2xl text-muted">
              Areas I'm growing into through my AI Engineer track. Happy to take on suitable, well-scoped projects here.
            </p>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {developing.map((s) => (
                <ServiceCard key={s.id} s={s} detailed />
              ))}
            </div>
          </>
        )}
        <div className="mt-14 rounded-2xl bg-surface p-6 md:flex md:items-center md:justify-between">
          <p className="text-lg font-semibold">Have something specific in mind?</p>
          <Link to="/hire" className="btn btn-primary mt-4 md:mt-0">
            Start an inquiry
          </Link>
        </div>
      </div>
    </>
  );
}
