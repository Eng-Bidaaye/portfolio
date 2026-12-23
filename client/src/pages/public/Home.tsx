import { ArrowRight, ArrowUpRight, Download, Lock, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "../../components/Logo";
import { Icon, SmartLink } from "../../components/ui";
import { usePageMeta, usePublic, useSite } from "../../lib/site";
import type { HomeData, Pillar } from "../../lib/types";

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

const HEADLINE = "AI Engineer | Digital Health & Health Information Systems | Data & Automation";

function ProfileMotion({ photoUrl, name }: { photoUrl?: string | null; name: string }) {
  return (
    <div className="mx-auto grid w-full max-w-[22rem] justify-items-center gap-5">
      {photoUrl && (
        <div className="relative isolate grid aspect-square w-full max-w-[19rem] place-items-center">
          <svg aria-hidden="true" viewBox="0 0 320 320" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
            <circle cx="160" cy="160" r="153" stroke="#62b7e5" strokeOpacity=".26" strokeDasharray="2 9" />
            <circle cx="160" cy="160" r="142" stroke="#0072B0" strokeWidth="2" pathLength="1" className="profile-orbit" />
            <circle cx="160" cy="160" r="142" stroke="#62b7e5" strokeWidth="2" className="profile-orbit-pulse" />
            <circle cx="160" cy="160" r="142" stroke="#62b7e5" strokeWidth="3" pathLength="1" className="profile-orbit-highlight" />
            <g className="profile-orbit-nodes">
              <circle cx="279" cy="82" r="5" fill="var(--accent)" />
              <circle cx="31" cy="219" r="4" fill="#62b7e5" />
              <circle cx="210" cy="294" r="3" fill="#62b7e5" />
            </g>
            <g className="profile-orbit-runner">
              <g stroke="#62b7e5" strokeWidth="1.4" strokeLinecap="round">
                <path d="M-42 1h25M-53 8h29M-37 15h17" />
              </g>
              <circle cx="-41" cy="1" r="2.7" fill="var(--accent)" />
              <circle cx="-49" cy="8" r="2" fill="#62b7e5" />
              <circle cx="-28" cy="15" r="2.1" fill="#62b7e5" />
              <g strokeLinecap="round" strokeLinejoin="round">
                <path className="profile-runner-limb" d="m0 5-9 12-10-2" stroke="#62b7e5" strokeWidth="3.5" />
                <path className="profile-runner-limb" d="m6-13-9 7-11-4" stroke="#62b7e5" strokeWidth="3" />
                <path d="m0 5 6-18" stroke="white" strokeWidth="5" />
                <path className="profile-runner-limb profile-runner-limb-front" d="m0 5 12 9-3 13" stroke="white" strokeWidth="3.5" />
                <path className="profile-runner-limb profile-runner-limb-front" d="m6-13 7 8 10-4" stroke="white" strokeWidth="3" />
              </g>
              <circle cx="11" cy="-21" r="4.5" fill="white" />
            </g>
          </svg>
          <div aria-hidden="true" className="profile-orbit-wordmark absolute inset-x-0 bottom-[12%] z-0 flex justify-center">
            <Logo className="w-full text-white opacity-20" />
          </div>
          <div className="profile-orbit-photo relative z-10 aspect-square w-[81%] overflow-hidden rounded-full border border-white/20">
            <img src={photoUrl} alt={name} fetchPriority="high" width={400} height={400} className="h-full w-full object-cover" />
          </div>
        </div>
      )}
      {!photoUrl && <Logo className="h-8 max-w-full text-white" />}
    </div>
  );
}

export default function Home() {
  usePageMeta(null);
  const { data: site, isPending: sitePending } = useSite();
  const profile = site?.profile;
  const homepage = site?.homepage;
  const name = profile?.fullName ?? "Aweis Ahmed Sabrie";
  const { data: home } = usePublic<HomeData>(["home"], "/home");
  const projects =
    homepage?.sections?.find((section) => section.key === "projects")?.enabled === false ? [] : (home?.projects.slice(0, 3) ?? []);

  return (
    <>
      <section className="portfolio-hero border-b border-line">
        <div className="wrap grid items-center gap-9 py-12 sm:py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16 lg:py-24">
          <div className="home-intro-copy min-w-0">
            <div aria-hidden="true" className="mb-6 h-1 w-12 rounded-full bg-accent" />
            <h1 className="display max-w-[14ch] text-[clamp(2.65rem,6vw,5.4rem)] leading-[0.98] !text-white [overflow-wrap:anywhere]">
              {name}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#d6e6f5] sm:text-xl">{HEADLINE}</p>
            {homepage?.description && <p className="mt-4 max-w-lg text-[#c2d7e9]">{homepage.description}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <SmartLink href={homepage?.primaryCta.href ?? "/projects"} className="btn btn-primary group">
                {homepage?.primaryCta.label ?? "View projects"}
                <ArrowRight
                  className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5"
                  aria-hidden="true"
                />
              </SmartLink>
              <SmartLink
                href={homepage?.secondaryCta.href ?? "/contact"}
                className="btn group border border-white/35 text-white hover:border-white"
              >
                <Mail
                  className="size-4 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-visible:-translate-y-0.5"
                  aria-hidden="true"
                />
                {homepage?.secondaryCta.label ?? "Contact"}
              </SmartLink>
              {homepage?.showCvButton !== false && site?.cv && (
                <a href="/api/public/cv" className="btn group text-white hover:bg-white/10">
                  <Download
                    className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5 motion-safe:group-focus-visible:translate-y-0.5"
                    aria-hidden="true"
                  />
                  Download CV
                </a>
              )}
            </div>
          </div>
          {!sitePending && <ProfileMotion photoUrl={profile?.photoUrl} name={name} />}
        </div>
      </section>
      {projects.length > 0 && (
        <section id="selected-work" aria-labelledby="selected-work-title" className="wrap scroll-mt-24 py-12 md:py-18">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="selected-work-title" className="display text-3xl sm:text-4xl">
              Selected work
            </h2>
            <Link to="/projects" className="link inline-flex items-center gap-2 font-semibold">
              All projects <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {projects.map((project) => (
              <article
                key={project.id}
                className="portfolio-project group relative flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-6"
              >
                {project.coverImage && (
                  <img src={project.coverImage} alt="" loading="lazy" className="mb-5 aspect-video w-full rounded-lg object-cover" />
                )}
                <div className="flex items-start justify-between gap-3 text-brand-ink">
                  <p className="text-sm font-semibold">{project.category}</p>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-within:-translate-y-0.5"
                  />
                </div>
                <h3 className="mt-3 text-xl font-bold">
                  <Link
                    to={`/projects/${project.slug}`}
                    className="after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-brand-ink"
                  >
                    {project.title}
                  </Link>
                </h3>
                <p className="mt-2 text-muted">{project.summary}</p>
                {project.isConfidential && (
                  <p className="mt-auto flex items-center gap-1.5 pt-4 text-sm text-muted">
                    <Lock className="size-4" aria-hidden="true" /> Confidential
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      <section aria-labelledby="home-contact-title" className="border-y border-line bg-surface">
        <div className="wrap flex flex-wrap items-center justify-between gap-5 py-10 md:py-14">
          <h2 id="home-contact-title" className="display text-2xl sm:text-3xl">
            Let’s work together
          </h2>
          <Link to="/contact" className="btn btn-primary">
            Get in touch <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
