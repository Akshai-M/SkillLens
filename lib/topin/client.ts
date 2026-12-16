// Low-level client for the Topin assessments API (nw_integrations). Server-only: the API key
// comes from TOPIN_API_KEY and must never reach the browser. See topin-api-reference.md.

const BASE_URL = "https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations";

/** Topin caps every page and batch at 20 items. */
export const TOPIN_PAGE_SIZE = 20;

/** A 400 from Topin carries a res_status enum (INVALID_ASSESSMENT_ID, ORG_ASSESSMENT_NOT_STARTED, …). */
export class TopinError extends Error {
  constructor(
    readonly path: string,
    readonly httpStatus: number,
    readonly resStatus: string,
    message: string,
  ) {
    super(`Topin ${path} → ${httpStatus} ${resStatus}: ${message}`);
    this.name = "TopinError";
  }
}

function apiKey(): string {
  // X-API-KEY is accepted for local .env files; hosting platforms need the TOPIN_API_KEY name.
  const key = process.env.TOPIN_API_KEY || process.env["X-API-KEY"];
  if (!key) throw new Error("TOPIN_API_KEY is not set");
  return key;
}

const RETRY_DELAYS_MS = [1000, 3000, 8000, 15000, 30000];

/** Topin sometimes leaves a connection open without answering; give up and retry after this. */
const REQUEST_TIMEOUT_MS = 60_000;

/**
 * Rate limits and server errors are worth retrying; any other 400 is a real answer.
 * Topin reports its rate limit as a 400 with res_status RATE_LIMIT_EXCEEDED, not a 429.
 */
function retryable(status: number, text: string): boolean {
  return status === 429 || status >= 500 || (status === 400 && text.includes("RATE_LIMIT_EXCEEDED"));
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown, query?: Record<string, string | number>): Promise<T> {
  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, String(v));

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers: { "X-API-KEY": apiKey(), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      // Network failure or timeout: retry like a 5xx.
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw error;
    }

    let text: string;
    try {
      text = await res.text();
    } catch (error) {
      // The body stalled past the timeout.
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw error;
    }
    if (res.ok) return (text ? JSON.parse(text) : {}) as T;
    if (retryable(res.status, text) && attempt < RETRY_DELAYS_MS.length) {
      await sleep(RETRY_DELAYS_MS[attempt]);
      continue;
    }

    let resStatus = "UNKNOWN";
    let message = text.slice(0, 300);
    try {
      const json = JSON.parse(text) as { res_status?: string; response?: string };
      resStatus = json.res_status ?? resStatus;
      message = json.response ?? message;
    } catch {}
    throw new TopinError(path, res.status, resStatus, message);
  }
}

export function topinPost<T>(path: string, body: unknown, query?: Record<string, string | number>): Promise<T> {
  return request<T>("POST", path, body, query);
}

export function topinGet<T>(path: string): Promise<T> {
  return request<T>("GET", path);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs `fn` over `items` with at most `limit` calls in flight; results keep input order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
