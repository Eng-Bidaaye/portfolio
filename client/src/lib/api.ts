/** Thin fetch wrapper. Same-origin cookies; CSRF token attached to every write. */
let csrfToken: string | null = null;
export const setCsrf = (t: string | null) => {
  csrfToken = t;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { fieldErrors?: Record<string, string[]>; formErrors?: string[]; [k: string]: unknown },
  ) {
    super(message);
  }
}

type Opts = { method?: string; body?: unknown; signal?: AbortSignal; query?: Record<string, string | number | boolean | undefined | null> };

export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  const qs = opts.query
    ? "?" +
      new URLSearchParams(
        Object.entries(opts.query)
          .filter(([, v]) => v !== undefined && v !== null && v !== "")
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : "";
  const headers: Record<string, string> = { Accept: "application/json" };
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;

  const res = await fetch(`/api${path}${qs === "?" ? "" : qs}`, {
    method,
    headers,
    credentials: "same-origin",
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
    signal: opts.signal,
  });
  if (res.status === 204) return undefined as T;
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.details);
  return data as T;
}

/** Field errors from a validation failure, flattened to { field: "message" }. */
export function fieldErrors(e: unknown): Record<string, string> {
  if (!(e instanceof ApiError) || !e.details?.fieldErrors) return {};
  return Object.fromEntries(Object.entries(e.details.fieldErrors).map(([k, v]) => [k, (v as string[])[0]]));
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const fe = fieldErrors(e);
    const first = Object.entries(fe)[0];
    if (e.status === 400 && first) return `${first[0]}: ${first[1]}`;
    if (e.status === 0 || e.status >= 500) return "The server could not complete this request. Try again in a moment.";
    return e.message;
  }
  if (e instanceof TypeError) return "Can't reach the server. Check your connection and try again.";
  return "Something went wrong.";
}
