import { HTTP_TIMEOUT_MS } from "../constants.js";
import { OpenBankError } from "./errors.js";
import { redactSecrets, safeLog } from "./redact.js";

export interface HttpRequestOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  timeoutMs?: number;
  retries?: number;
}

export interface HttpResponse<T> {
  status: number;
  data: T;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function buildUrl(base: string, query?: Record<string, string | number | undefined>): string {
  const url = new URL(base);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

export async function httpRequest<T>(url: string, options: HttpRequestOptions = {}): Promise<HttpResponse<T>> {
  const method = options.method ?? "GET";
  const timeoutMs = options.timeoutMs ?? HTTP_TIMEOUT_MS;
  const maxRetries = options.retries ?? 3;
  const target = buildUrl(url, options.query);

  let attempt = 0;
  let lastError: unknown;

  while (attempt <= maxRetries) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      };
      const init: RequestInit = {
        method,
        headers,
        signal: controller.signal,
      };
      if (options.body !== undefined) {
        init.body = JSON.stringify(options.body);
      }
      const response = await fetch(target, init);
      const text = await response.text();
      let data: unknown = undefined;
      if (text.length > 0) {
        try {
          data = JSON.parse(text) as unknown;
        } catch {
          data = { raw: text.slice(0, 200) };
        }
      }

      if (!response.ok) {
        if (isRetryableStatus(response.status) && attempt < maxRetries) {
          const delay = Math.min(1000 * 2 ** attempt, 8000);
          safeLog(`[http] retry ${attempt + 1} after ${response.status} for ${method} ${redactSecrets(url)}`);
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw mapHttpError(response.status, url);
      }

      return { status: response.status, data: data as T };
    } catch (error) {
      lastError = error;
      if (error instanceof OpenBankError) {
        throw error;
      }
      const aborted = error instanceof Error && error.name === "AbortError";
      const network = error instanceof TypeError || aborted;
      if (network && attempt < maxRetries) {
        const delay = Math.min(1000 * 2 ** attempt, 8000);
        safeLog(`[http] retry ${attempt + 1} after network error for ${method} ${redactSecrets(url)}`);
        await sleep(delay);
        attempt += 1;
        continue;
      }
      if (aborted) {
        throw new OpenBankError(
          `Request timed out after ${timeoutMs}ms.`,
          "TIMEOUT",
          "Retry the request or check network connectivity to the banking API.",
        );
      }
      throw new OpenBankError(
        "Network error while contacting the banking API.",
        "NETWORK",
        "Check connectivity and retry. Live providers require outbound HTTPS access.",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new OpenBankError("Request failed after retries.", "RETRY_EXHAUSTED", "Wait and try again.");
}

function mapHttpError(status: number, url: string): OpenBankError {
  const host = safeHost(url);
  if (status === 401 || status === 403) {
    return new OpenBankError(
      `Authentication failed for ${host} (${status}).`,
      "AUTH",
      "Verify the BYOK credentials in environment variables. Secrets are never logged.",
    );
  }
  if (status === 404) {
    return new OpenBankError(
      `Resource not found at ${host}.`,
      "NOT_FOUND",
      "Check account, session, item or link identifiers.",
    );
  }
  if (status === 429) {
    return new OpenBankError(
      `Rate limited by ${host}.`,
      "RATE_LIMIT",
      "Wait before retrying. The client already retries transient 429 responses.",
    );
  }
  if (status >= 500) {
    return new OpenBankError(
      `Upstream server error from ${host} (${status}).`,
      "UPSTREAM",
      "Retry later. The banking API may be temporarily unavailable.",
    );
  }
  return new OpenBankError(
    `Request to ${host} failed with status ${status}.`,
    "HTTP_ERROR",
    "Check provider configuration and request parameters.",
  );
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "banking API";
  }
}
