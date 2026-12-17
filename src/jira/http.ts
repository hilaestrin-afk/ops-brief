/**
 * The only door to Jira. Everything Ops Brief asks Jira goes through here.
 *
 * Read-only by construction:
 * - get() sends GET requests and nothing else.
 * - readPost() exists only for Jira's bulk fetch, which reads issues but
 *   needs a POST body. Any other POST path is refused before it leaves.
 * There is no method for PUT, PATCH or DELETE, and tests/jira-readonly.test.ts
 * fails if anyone adds one.
 *
 * Polite to Jira: at most 4 requests at a time. On 429 (slow down) or a
 * temporary 5xx it waits at least as long as Jira's Retry-After header says,
 * then doubles the wait with a little randomness, up to 4 tries.
 *
 * Safe errors: the email and token never appear in an error message or log.
 */

export const API_PREFIX = "/rest/api/3/";

/** The only POST paths allowed, and each one only reads. */
export const READ_ONLY_POST_PATHS: readonly string[] = ["/rest/api/3/issue/bulkfetch"];

export type JiraErrorKind = "auth" | "forbidden" | "not_found" | "rate_limited" | "unavailable" | "bad_response" | "network";

const SAFE_MESSAGES: Record<JiraErrorKind, string> = {
  auth: "Can't reach Jira. Check the token and site in your settings.",
  forbidden: "The Jira user can't see this. Check that it can browse the projects in your settings.",
  not_found: "Jira couldn't find that. Check the site address and project keys in your settings.",
  rate_limited: "Jira asked us to slow down. Trying again shortly.",
  unavailable: "Jira didn't answer.",
  bad_response: "Jira sent an answer Ops Brief couldn't read.",
  network: "Can't reach Jira. Check the site address in your settings.",
};

export class JiraError extends Error {
  readonly kind: JiraErrorKind;
  readonly status: number | null;

  constructor(kind: JiraErrorKind, status: number | null = null) {
    super(SAFE_MESSAGES[kind]);
    this.name = "JiraError";
    this.kind = kind;
    this.status = status;
  }
}

export interface JiraHttpOptions {
  site: string;
  email: string;
  token: string;
  fetch?: typeof fetch;
  maxConcurrent?: number;
  maxTries?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export interface JiraHttp {
  get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>;
  readPost<T>(path: string, body: unknown): Promise<T>;
  /** How many requests reached Jira, for the setup check and tests. */
  readonly requestCount: number;
}

/** Waits for a free slot so no more than `limit` requests run at once. */
function createLimiter(limit: number) {
  let running = 0;
  const queue: (() => void)[] = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (running >= limit) await new Promise<void>((resolve) => queue.push(resolve));
    running++;
    try {
      return await task();
    } finally {
      running--;
      queue.shift()?.();
    }
  };
}

function retryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

function kindForStatus(status: number): JiraErrorKind {
  if (status === 401) return "auth";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "unavailable";
  return "bad_response";
}

export function createJiraHttp(options: JiraHttpOptions): JiraHttp {
  const site = new URL(options.site);
  if (site.protocol !== "https:") throw new Error("The Jira site must be an https:// address.");
  const doFetch = options.fetch ?? fetch;
  const maxTries = options.maxTries ?? 4;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const random = options.random ?? Math.random;
  const limit = createLimiter(options.maxConcurrent ?? 4);
  // Built once and kept in this closure only. Never logged, never returned.
  const authorization = "Basic " + Buffer.from(`${options.email}:${options.token}`).toString("base64");
  let requestCount = 0;

  function urlFor(path: string, query?: Record<string, string | number | undefined>): URL {
    if (!path.startsWith(API_PREFIX) || path.includes("..")) {
      throw new Error(`Ops Brief only calls Jira's REST API (${API_PREFIX}).`);
    }
    const url = new URL(path, site);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  async function send<T>(method: "GET" | "POST", url: URL, body?: unknown): Promise<T> {
    let wait = 1000;
    for (let attempt = 1; ; attempt++) {
      let response: Response;
      try {
        requestCount++;
        response = await limit(() =>
          doFetch(url, {
            method,
            headers: {
              Authorization: authorization,
              Accept: "application/json",
              ...(body === undefined ? {} : { "Content-Type": "application/json" }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            redirect: "error",
            signal: AbortSignal.timeout(timeoutMs),
          }),
        );
      } catch {
        if (attempt >= maxTries) throw new JiraError("network");
        await sleep(wait + random() * 250);
        wait *= 2;
        continue;
      }

      if (response.ok) {
        try {
          return (await response.json()) as T;
        } catch {
          throw new JiraError("bad_response", response.status);
        }
      }

      const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
      if (!retryable || attempt >= maxTries) throw new JiraError(kindForStatus(response.status), response.status);

      const asked = retryAfterMs(response.headers.get("Retry-After"));
      await sleep(Math.max(asked ?? 0, wait) + random() * 250);
      wait *= 2;
    }
  }

  return {
    get<T>(path: string, query?: Record<string, string | number | undefined>) {
      return send<T>("GET", urlFor(path, query));
    },
    readPost<T>(path: string, body: unknown) {
      if (!READ_ONLY_POST_PATHS.includes(path)) {
        throw new Error(`Ops Brief only reads from Jira. ${path} isn't on the list of read-only requests.`);
      }
      return send<T>("POST", urlFor(path), body);
    },
    get requestCount() {
      return requestCount;
    },
  };
}
