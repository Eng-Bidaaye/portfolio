import { Download, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { CertificateCard, EventCard, PostCard, ProjectCard, ServiceCard, Timeline } from "../../components/cards";
import { HeroVisual } from "../../components/HeroVisual";
import { RotatingTitle } from "../../components/RotatingTitle";
import { ErrorState, Icon, SectionTitle, SmartLink, Spinner } from "../../components/ui";
import { fmtRange } from "../../lib/format";
import { usePageMeta, usePublic, useSite } from "../../lib/site";
import type { HomeData, Pillar, SectionKey } from "../../lib/types";

const DEFAULT_SECTIONS: SectionKey[] = [
  "pillars",
  "about",
  "projects",
  "experience",
  "skills",
  "education",
  "certificates",
  "events",
  "blog",
  "services",
  "testimonials",
  "cta",
];

function Hero() {
  const { data: site } = useSite();
  const p = site?.profile;
  const h = site?.homepage;
  const titles = h?.rotatingTitles?.length ? h.rotatingTitles : [{ text: "AI Engineer", emphasis: true }];
  const avail = site?.availability;
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="wrap grid items-center gap-10 py-12 md:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-6">
        <div className="relative z-10">
          <p className="text-lg font-medium text-muted">{h?.greeting ?? `Hi, I'm ${p?.fullName ?? "Aweis Ahmed Sabrie"}.`}</p>
          <h1 className="sr-only">
            {p?.fullName} — {p?.headline}
          </h1>
          <div className="mt-3">
            <RotatingTitle titles={titles} />
          </div>
          {p?.headline && (
            <p className="mt-6 max-w-xl border-l-4 border-accent pl-4 font-display text-base font-semibold [font-stretch:105%] md:text-lg">
              {p.headline}
            </p>
          )}
          {h?.description && <p className="mt-5 max-w-xl text-lg text-muted">{h.description}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <SmartLink href={h?.primaryCta.href ?? "/projects"} className="btn btn-primary">
              {h?.primaryCta.label ?? "Explore My Work"}
            </SmartLink>
            <SmartLink href={h?.secondaryCta.href ?? "/contact"} className="btn btn-outline">
              {h?.secondaryCta.label ?? "Let's Connect"}
            </SmartLink>
            {h?.showCvButton !== false && site?.cv && (
              <a href="/api/public/cv" className="btn btn-ghost">
                <Download className="size-4" aria-hidden="true" /> Download My CV
              </a>
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            {p?.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden="true" />
                {p.location}
              </span>
            )}
            {avail && avail.status !== "unavailable" && (
              <Link to="/hire" className="inline-flex items-center gap-2 hover:text-ink">
                <span className={`size-2.5 rounded-[3px] ${avail.status === "available" ? "bg-ok" : "bg-warn"}`} aria-hidden="true" />
                {avail.status === "available" ? "Available for opportunities" : "Limited availability"}
              </Link>
            )}
          </div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[22rem] sm:max-w-[26rem] lg:max-w-[30rem]">
          <HeroVisual variant={h?.heroVisual ?? "neural"} className="absolute inset-0 h-full w-full" />
          {p?.photoUrl && (
            <div className="absolute inset-[16%] overflow-hidden rounded-[22%] border-4 border-bg shadow-[0_20px_60px_-20px_rgba(16,42,67,0.45)]">
              <img src={p.photoUrl} alt={p.fullName} className="h-full w-full object-cover" fetchPriority="high" />
            </div>
          )}
          <span className="absolute bottom-[12%] right-[10%] size-5 rounded-[4px] bg-accent" aria-hidden="true" />
          <span className="absolute bottom-[8%] right-[17%] size-3 rounded-[3px] bg-accent/80" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

export function Pillars({ items }: { items: Pillar[] }) {
  const sorted = [...items].sort((a, b) => Number(b.primary) - Number(a.primary));
  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr_1fr]">
      {sorted.map((p) => (
        <article
          key={p.title}
          className={`flex flex-col rounded-2xl p-6 md:p-7 ${p.primary ? "bg-brand text-white lg:row-span-1" : "border border-line bg-bg"}`}
          style={p.primary ? { ["--ink" as string]: "#ffffff" } : undefined}
        >
          <span className={`grid size-12 place-items-center rounded-xl ${p.primary ? "bg-brand-strong" : "bg-brand/10 text-brand-ink"}`}>
            <Icon name={p.icon} className="size-6" />
          </span>
          {p.tagline && <p className={`mt-5 text-sm font-medium ${p.primary ? "text-white" : "text-muted"}`}>{p.tagline}</p>}
          <h3 className={`mt-1 font-extrabold ${p.primary ? "text-2xl md:text-3xl" : "text-xl"}`}>{p.title}</h3>
          {p.description && <p className={`mt-3 ${p.primary ? "text-white" : "text-muted"}`}>{p.description}</p>}
          {p.focus.length > 0 && (
            <ul className="mt-auto flex flex-wrap gap-1.5 pt-5">
              {p.focus.map((f) => (
                <li
                  key={f}
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${p.primary ? "bg-brand-strong text-white" : "bg-surface-2"}`}
                >
                  {f}
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

export default function Home() {
  usePageMeta(null);
  const { data: site } = useSite();
  const home = usePublic<HomeData>(["home"], "/home");
  const h = site?.homepage;
  const sections = h?.sections?.length
    ? h.sections.filter((s) => s.enabled)
    : DEFAULT_SECTIONS.map((key) => ({ key, enabled: true, title: null }));
  const d = home.data;

  const render = (key: SectionKey, title?: string | null) => {
    switch (key) {
      case "pillars":
        return site?.pillars?.items?.length ? (
          <section key={key} className="wrap py-16 md:py-20" aria-labelledby="s-pillars">
            <h2 id="s-pillars" className="mb-8 text-2xl font-extrabold md:text-3xl">
              {title ?? "Three connected pillars"}
            </h2>
            <Pillars items={site.pillars.items} />
          </section>
        ) : null;
      case "about":
        return site?.profile?.shortBio ? (
          <section key={key} className="bg-surface py-16 md:py-20">
            <div className="wrap grid gap-8 md:grid-cols-[1fr_2fr]">
              <h2 className="text-2xl font-extrabold md:text-3xl">{title ?? "About me"}</h2>
              <div>
                <p className="max-w-2xl text-lg md:text-xl">{site.profile.shortBio}</p>
                <Link to="/about" className="link mt-5 inline-block font-semibold">
                  Read my full story
                </Link>
              </div>
            </div>
          </section>
        ) : null;
      case "projects":
        return d?.projects.length ? (
          <section key={key} className="wrap py-16 md:py-20">
            <SectionTitle
              title={title ?? "Featured projects"}
              action={
                <Link to="/projects" className="btn btn-outline btn-sm">
                  All projects
                </Link>
              }
            />
            <div className="grid gap-6 md:grid-cols-2">
              {d.projects.map((p, i) => {
                const wide = i === 0 && d.projects.length % 2 === 1;
                return (
                  <div key={p.id} className={wide ? "md:col-span-2" : ""}>
                    <ProjectCard p={p} large={wide || i < 2} />
                  </div>
                );
              })}
            </div>
          </section>
        ) : null;
      case "experience":
        return d?.experience.length ? (
          <section key={key} className="bg-surface py-16 md:py-20">
            <div className="wrap">
              <SectionTitle
                title={title ?? "Experience highlights"}
                action={
                  <Link to="/experience" className="btn btn-outline btn-sm">
                    Full experience
                  </Link>
                }
              />
              <Timeline items={d.experience} compact />
            </div>
          </section>
        ) : null;
      case "skills":
        return d?.skillCategories.length ? (
          <section key={key} className="wrap py-16 md:py-20">
            <SectionTitle
              title={title ?? "Skills & technologies"}
              action={
                <Link to="/skills" className="btn btn-outline btn-sm">
                  All skills
                </Link>
              }
            />
            <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {d.skillCategories.map((c) => (
                <div key={c.id}>
                  <h3 className="flex items-center gap-2 text-base font-bold">
                    <Icon name={c.icon} className="size-5 text-brand-ink" /> {c.name}
                  </h3>
                  <p className="mt-2 text-muted">{c.skills.map((s) => s.name).join(", ")}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null;
      case "education":
        return d?.education.length ? (
          <section key={key} className="wrap py-12">
            <SectionTitle
              title={title ?? "Education"}
              action={
                <Link to="/education" className="btn btn-outline btn-sm">
                  Education details
                </Link>
              }
            />
            <ul className="grid gap-5 md:grid-cols-2">
              {d.education.map((e) => (
                <li key={e.id} className="rounded-2xl border border-line p-6">
                  <p className="text-sm text-muted">{e.isCurrent ? "In progress" : fmtRange(e.startDate, e.endDate)}</p>
                  <h3 className="mt-1 text-lg font-bold">{e.qualification}</h3>
                  <p className="text-brand-ink">{e.institution}</p>
                  {e.specialization && <p className="mt-1 text-sm text-muted">Specialisation: {e.specialization}</p>}
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      case "certificates":
        return d?.certificates.length ? (
          <section key={key} className="wrap py-16">
            <SectionTitle
              title={title ?? "Certifications"}
              action={
                <Link to="/certifications" className="btn btn-outline btn-sm">
                  All certifications
                </Link>
              }
            />
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {d.certificates.map((c) => (
                <CertificateCard key={c.id} c={c} />
              ))}
            </div>
          </section>
        ) : null;
      case "events":
        return d?.events.length ? (
          <section key={key} className="wrap py-16">
            <SectionTitle
              title={title ?? "Events & activities"}
              action={
                <Link to="/events" className="btn btn-outline btn-sm">
                  All events
                </Link>
              }
            />
            <div className="grid gap-5 lg:grid-cols-2">
              {d.events.map((e) => (
                <EventCard key={e.id} e={e} />
              ))}
            </div>
          </section>
        ) : null;
      case "blog":
        return d?.posts.length ? (
          <section key={key} className="wrap py-16">
            <SectionTitle
              title={title ?? "Latest insights"}
              action={
                <Link to="/blog" className="btn btn-outline btn-sm">
                  All articles
                </Link>
              }
            />
            <div className="grid gap-8 md:grid-cols-3">
              {d.posts.map((p) => (
                <PostCard key={p.id} p={p} />
              ))}
            </div>
          </section>
        ) : null;
      case "services":
        return d?.services.length ? (
          <section key={key} className="bg-surface py-16 md:py-20">
            <div className="wrap">
              <SectionTitle
                title={title ?? "How I can help"}
                action={
                  <Link to="/services" className="btn btn-outline btn-sm">
                    All services
                  </Link>
                }
              />
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {d.services.map((s) => (
                  <ServiceCard key={s.id} s={s} />
                ))}
              </div>
            </div>
          </section>
        ) : null;
      case "testimonials":
        return d?.testimonials.length ? (
          <section key={key} className="wrap py-16">
            <h2 className="mb-8 text-2xl font-extrabold md:text-3xl">{title ?? "What people say"}</h2>
            <div className="grid gap-6 md:grid-cols-2">
              {d.testimonials.map((t) => (
                <figure key={t.id} className="rounded-2xl border border-line p-6">
                  <blockquote className="text-lg">“{t.quote}”</blockquote>
                  <figcaption className="mt-4 flex items-center gap-3">
                    {t.avatarUrl && <img src={t.avatarUrl} alt="" className="size-10 rounded-full object-cover" />}
                    <span>
                      <span className="block font-semibold">{t.name}</span>
                      <span className="text-sm text-muted">{[t.role, t.organization].filter(Boolean).join(", ")}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null;
      case "cta":
        return (
          <section key={key} className="wrap py-16">
            <div className="relative overflow-hidden rounded-3xl bg-navy px-6 py-12 text-white md:px-12 md:py-16">
              <div className="absolute -right-6 -top-6 grid grid-cols-4 gap-2 opacity-70" aria-hidden="true">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className={`size-4 rounded-[3px] ${i % 5 === 0 ? "bg-accent" : "bg-brand"}`}
                    style={{ opacity: 0.3 + ((i * 37) % 70) / 100 }}
                  />
                ))}
              </div>
              <h2 className="max-w-2xl text-2xl font-extrabold !text-white md:text-4xl">{title ?? "Let's build something useful"}</h2>
              <p className="mt-4 max-w-xl text-lg text-[#c4d4e3]">
                {site?.availability?.message ?? "Tell me about your role, project or idea."}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/hire" className="btn btn-accent">
                  Work with me
                </Link>
                <Link to="/contact" className="btn border-[1.5px] border-white/30 text-white hover:border-white">
                  Send a message
                </Link>
              </div>
            </div>
          </section>
        );
    }
  };

  return (
    <>
      <Hero />
      {home.isLoading && (
        <div className="wrap">
          <Spinner />
        </div>
      )}
      {home.isError && (
        <div className="wrap py-10">
          <ErrorState onRetry={() => home.refetch()} />
        </div>
      )}
      {sections.map((s) => render(s.key, s.title))}
    </>
  );
}
