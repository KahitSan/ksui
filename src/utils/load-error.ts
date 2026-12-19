// Plain-word error mapping and retry classification for failed data loads.

const RETRYABLE_STATUSES = new Set([408, 500, 502, 503, 504]);
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 422]);

const NETWORK_ERROR_RE =
  /\b(failed to fetch|networkerror|network request failed|load failed|err_network|err_internet_disconnected|econnrefused|enotfound|econnreset|fetch failed)\b/i;
const TIMEOUT_ERROR_RE = /\b(timeout|timed out|time out|aborted|aborterror|timeouterror)\b/i;
const STATUS_CODE_RE = /\b(?:http|status(?:\s+code)?)\s*[:(]?\s*([45]\d{2})\b/i;
const BARE_STATUS_RE = /^([45]\d{2})(?:\b|$)/;

/**
 * Extract an HTTP status code from a number, Response-like object, Error with
 * `status`/`statusCode`, or status text such as "HTTP 503".
 */
export function extractHttpStatus(errOrStatus: unknown): number | null {
  if (typeof errOrStatus === "number" && Number.isFinite(errOrStatus)) {
    return errOrStatus >= 100 && errOrStatus <= 599 ? Math.trunc(errOrStatus) : null;
  }

  if (typeof errOrStatus === "object" && errOrStatus !== null) {
    const rec = errOrStatus as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
    for (const candidate of [rec.status, rec.statusCode, rec.response?.status]) {
      if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 100 && candidate <= 599) {
        return Math.trunc(candidate);
      }
    }
  }

  const text = readErrorText(errOrStatus);
  if (!text) return null;

  const trimmed = text.trim();
  const bare = BARE_STATUS_RE.exec(trimmed);
  if (bare) return Number(bare[1]);

  const match = STATUS_CODE_RE.exec(trimmed);
  return match ? Number(match[1]) : null;
}

function readErrorText(errOrStatus: unknown): string {
  if (typeof errOrStatus === "string") return errOrStatus;
  if (errOrStatus instanceof Error) return errOrStatus.message;
  if (typeof errOrStatus === "object" && errOrStatus !== null) {
    const rec = errOrStatus as { message?: unknown; error?: unknown };
    if (typeof rec.message === "string") return rec.message;
    if (typeof rec.error === "string") return rec.error;
  }
  return "";
}

function isTimeoutError(errOrStatus: unknown): boolean {
  if (typeof errOrStatus === "object" && errOrStatus !== null) {
    const name = (errOrStatus as { name?: unknown }).name;
    if (name === "AbortError" || name === "TimeoutError") return true;
  }
  const text = readErrorText(errOrStatus);
  return text.length > 0 && TIMEOUT_ERROR_RE.test(text);
}

function isNetworkError(errOrStatus: unknown): boolean {
  if (errOrStatus instanceof TypeError) return true;
  if (typeof errOrStatus === "object" && errOrStatus !== null) {
    const name = (errOrStatus as { name?: unknown }).name;
    if (name === "TypeError") return true;
  }
  const text = readErrorText(errOrStatus);
  return text.length > 0 && NETWORK_ERROR_RE.test(text);
}

/**
 * Convert a network failure, timeout, or HTTP error into a short plain-word
 * message suitable for display. Never exposes raw "Failed to fetch".
 */
export function formatLoadError(errOrStatus: unknown): string {
  const status = extractHttpStatus(errOrStatus);
  if (status === 401 || status === 403) return "You do not have access";
  if (status === 404) return "This item was not found";
  if (status !== null && RETRYABLE_STATUSES.has(status)) return "The server did not answer";

  if (isTimeoutError(errOrStatus)) return "The server did not answer";
  if (isNetworkError(errOrStatus)) return "No internet connection";

  if (status !== null && status >= 500) return "The server did not answer";
  if (status !== null && status >= 400) return "Could not load this data";

  return "The server did not answer";
}

/**
 * True when a failed load may succeed on automatic retry (network, timeout,
 * 408, or 500/502/503/504). False for client errors (400/401/403/404/422).
 */
export function isRetryableLoadError(errOrStatus: unknown): boolean {
  const status = extractHttpStatus(errOrStatus);
  if (status !== null) {
    if (NON_RETRYABLE_STATUSES.has(status)) return false;
    if (RETRYABLE_STATUSES.has(status)) return true;
    if (status >= 400 && status < 500) return false;
    if (status >= 500) return true;
  }

  if (isTimeoutError(errOrStatus)) return true;
  if (isNetworkError(errOrStatus)) return true;

  return false;
}
