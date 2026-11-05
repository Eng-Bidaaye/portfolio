import { CheckCircle2, Mail, MapPin, Paperclip } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader, SmartLink, SocialIcon } from "../../components/ui";
import { api, errorMessage, fieldErrors } from "../../lib/api";
import { usePageMeta, useSite } from "../../lib/site";
import { INQUIRY_CATEGORIES } from "../../lib/types";

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="hint">{hint}</p>
      )}
    </div>
  );
}

/** Honeypot field: hidden from people and assistive tech; bots fill it. */
function Honeypot() {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Leave this field empty
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

function Sent({ title, onReset }: { title: string; onReset: () => void }) {
  return (
    <div role="status" className="rounded-2xl border border-ok/40 bg-ok/10 p-8">
      <CheckCircle2 className="size-8 text-ok" aria-hidden="true" />
      <h2 className="mt-3 text-xl font-bold">{title}</h2>
      <p className="mt-2 text-muted">I'll reply to the email address you provided, usually within two working days.</p>
      <button className="btn btn-outline btn-sm mt-5" onClick={onReset}>
        Send another message
      </button>
    </div>
  );
}

const MAX_ATTACHMENT = 5 * 1024 * 1024;

/** Tracks when the visitor opened the form; the server treats near-instant submissions as spam. */
function useFormTimer() {
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  return {
    startedAt: () => startedAt.current,
    restart: () => {
      startedAt.current = Date.now();
    },
  };
}

export function HirePage() {
  usePageMeta("Work With Me");
  const { data: site } = useSite();
  const [params] = useSearchParams();
  const timer = useFormTimer();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const avail = site?.availability;
  const presetTitle = params.get("project") ?? params.get("service") ?? "";
  const presetCategory = params.get("service") ? "Freelance project" : "";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const f = fd.get("attachment");
    if (f instanceof File && f.size === 0) fd.delete("attachment");
    if (f instanceof File && f.size > MAX_ATTACHMENT) {
      setErrors({ attachment: "The attachment must be 5 MB or smaller." });
      return;
    }
    fd.set("startedAt", String(timer.startedAt()));
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      await api("/public/hire", { body: fd });
      setSent(true);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const statusText = {
    available: "Available for new opportunities",
    limited: "Limited availability",
    unavailable: "Not taking new work right now",
  };
  const statusColor = { available: "bg-ok", limited: "bg-warn", unavailable: "bg-danger" };

  return (
    <>
      <PageHeader
        title="Work with me"
        intro="Full-time and remote roles, freelance projects, consulting, digital health collaboration, training and speaking."
      >
        {avail && (
          <p className="mt-6 inline-flex items-center gap-2 rounded-lg border border-line bg-bg px-3 py-2 font-medium">
            <span className={`size-2.5 rounded-[3px] ${statusColor[avail.status]}`} aria-hidden="true" />
            {statusText[avail.status]}
          </p>
        )}
      </PageHeader>
      <div className="wrap grid gap-12 py-12 lg:grid-cols-[1fr_2fr]">
        <aside>
          {avail?.message && <p className="text-lg">{avail.message}</p>}
          {avail?.openTo && avail.openTo.length > 0 && (
            <>
              <h2 className="mt-8 text-lg font-bold">Open to</h2>
              <ul className="mt-3 space-y-2">
                {avail.openTo.map((o) => (
                  <li key={o} className="flex items-center gap-2">
                    <span className="size-2 rounded-[2px] bg-accent" aria-hidden="true" />
                    {o}
                  </li>
                ))}
              </ul>
            </>
          )}
          {site?.cv && (
            <a href="/api/public/cv" className="btn btn-outline mt-8">
              Download my CV
            </a>
          )}
        </aside>
        <div>
          {sent ? (
            <Sent
              title="Thanks, your inquiry was sent."
              onReset={() => {
                setSent(false);
                timer.restart();
              }}
            />
          ) : (
            <form onSubmit={submit} noValidate className="relative grid gap-5 rounded-2xl border border-line p-6 md:grid-cols-2 md:p-8">
              <Honeypot />
              <Field id="h-name" label="Full name" error={errors.name}>
                <input
                  id="h-name"
                  name="name"
                  required
                  maxLength={120}
                  autoComplete="name"
                  className="field"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "h-name-err" : undefined}
                />
              </Field>
              <Field id="h-email" label="Email" error={errors.email}>
                <input
                  id="h-email"
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  autoComplete="email"
                  className="field"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "h-email-err" : undefined}
                />
              </Field>
              <Field id="h-org" label="Organisation (optional)" error={errors.organization}>
                <input id="h-org" name="organization" maxLength={200} autoComplete="organization" className="field" />
              </Field>
              <Field id="h-cat" label="What is this about?" error={errors.category}>
                <select
                  id="h-cat"
                  name="category"
                  required
                  className="field"
                  defaultValue={presetCategory}
                  aria-invalid={!!errors.category}
                >
                  <option value="" disabled>
                    Choose one
                  </option>
                  {INQUIRY_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <div className="md:col-span-2">
                <Field id="h-title" label="Role or project title (optional)" error={errors.projectTitle}>
                  <input id="h-title" name="projectTitle" maxLength={200} className="field" defaultValue={presetTitle} />
                </Field>
              </div>
              <Field id="h-budget" label="Budget (optional)" hint="A range is fine.">
                <input id="h-budget" name="budget" maxLength={100} className="field" />
              </Field>
              <Field id="h-time" label="Timeline (optional)" hint="For example: start in March, 3 months.">
                <input id="h-time" name="timeline" maxLength={100} className="field" />
              </Field>
              <div className="md:col-span-2">
                <Field id="h-msg" label="Message" error={errors.message} hint="What you need, the context, and how to reach you.">
                  <textarea
                    id="h-msg"
                    name="message"
                    required
                    minLength={10}
                    maxLength={8000}
                    rows={6}
                    className="field"
                    aria-invalid={!!errors.message}
                    aria-describedby={errors.message ? "h-msg-err" : undefined}
                  />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field id="h-file" label="Attachment (optional)" error={errors.attachment} hint="PDF, Word (.docx) or image, up to 5 MB.">
                  <label
                    htmlFor="h-file"
                    className="flex cursor-pointer items-center gap-3 rounded-lg border-[1.5px] border-dashed border-line px-4 py-3 hover:border-brand"
                  >
                    <Paperclip className="size-5 text-muted" aria-hidden="true" />
                    <span className="truncate">{fileName ?? "Choose a file"}</span>
                  </label>
                  <input
                    id="h-file"
                    name="attachment"
                    type="file"
                    accept=".pdf,.docx,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
                  />
                </Field>
              </div>
              {formError && (
                <p role="alert" className="text-sm font-medium text-danger md:col-span-2">
                  {formError}
                </p>
              )}
              <div className="md:col-span-2">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? "Sending…" : "Send inquiry"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

export function ContactPage() {
  usePageMeta("Contact");
  const { data: site } = useSite();
  const timer = useFormTimer();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const p = site?.profile;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { ...Object.fromEntries(fd.entries()), startedAt: timer.startedAt() };
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      await api("/public/contact", { body });
      setSent(true);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Contact" intro="Questions, collaboration or just a hello. I read every message." />
      <div className="wrap grid gap-12 py-12 lg:grid-cols-[1fr_2fr]">
        <aside className="space-y-6">
          {p?.emails?.map((e) => (
            <div key={e.email}>
              <p className="text-sm text-muted">{e.label}</p>
              <a href={`mailto:${e.email}`} className="mt-0.5 inline-flex items-center gap-2 break-all font-semibold hover:text-brand-ink">
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                {e.email}
              </a>
            </div>
          ))}
          {p?.location && (
            <p className="inline-flex items-center gap-2">
              <MapPin className="size-4" aria-hidden="true" /> {p.location}
            </p>
          )}
          {site?.social && site.social.length > 0 && (
            <div>
              <p className="text-sm text-muted">Elsewhere</p>
              <ul className="mt-2 space-y-2">
                {site.social
                  .filter((s) => s.platform !== "email")
                  .map((s) => (
                    <li key={s.id}>
                      <SmartLink href={s.url} className="inline-flex items-center gap-2 font-medium hover:text-brand-ink">
                        <SocialIcon platform={s.platform} className="size-4" /> {s.label}
                      </SmartLink>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <p className="text-sm text-muted">
            Looking to hire or start a project?{" "}
            <SmartLink href="/hire" className="link">
              Use the work inquiry form
            </SmartLink>
            .
          </p>
        </aside>
        <div>
          {sent ? (
            <Sent
              title="Thanks, your message was sent."
              onReset={() => {
                setSent(false);
                timer.restart();
              }}
            />
          ) : (
            <form onSubmit={submit} noValidate className="relative grid gap-5 rounded-2xl border border-line p-6 md:grid-cols-2 md:p-8">
              <Honeypot />
              <Field id="c-name" label="Your name" error={errors.name}>
                <input
                  id="c-name"
                  name="name"
                  required
                  maxLength={120}
                  autoComplete="name"
                  className="field"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "c-name-err" : undefined}
                />
              </Field>
              <Field id="c-email" label="Email" error={errors.email}>
                <input
                  id="c-email"
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  autoComplete="email"
                  className="field"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "c-email-err" : undefined}
                />
              </Field>
              <div className="md:col-span-2">
                <Field id="c-subject" label="Subject (optional)">
                  <input id="c-subject" name="subject" maxLength={200} className="field" />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field id="c-msg" label="Message" error={errors.message}>
                  <textarea
                    id="c-msg"
                    name="message"
                    required
                    minLength={10}
                    maxLength={5000}
                    rows={7}
                    className="field"
                    aria-invalid={!!errors.message}
                    aria-describedby={errors.message ? "c-msg-err" : undefined}
                  />
                </Field>
              </div>
              {formError && (
                <p role="alert" className="text-sm font-medium text-danger md:col-span-2">
                  {formError}
                </p>
              )}
              <div className="md:col-span-2">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? "Sending…" : "Send message"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
