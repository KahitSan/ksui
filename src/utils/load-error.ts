// Plain-word error mapping, scenario classification, and retry classification for failed data loads.

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 422]);

const UPGRADE_ERROR_RE =
  /\b(failed to load plugin|plugin\b.*\b(?:not verified|unverified|unavailable|updating|outdated)|version mismatch|incompatible version|chunkloaderror|loading (?:css )?chunk|failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|remote entry|being updated|under maintenance)\b/i;
const OFFLINE_ERROR_RE =
  /\b(offline|err_internet_disconnected|no internet|internet connection lost|you appear to be offline)\b/i;
const NETWORK_ERROR_RE =
  /\b(failed to fetch|networkerror|network request failed|load failed|err_network|err_internet_disconnected|econnrefused|enotfound|econnreset|fetch failed)\b/i;
const TIMEOUT_ERROR_RE = /\b(timeout|timed out|time out|aborted|aborterror|timeouterror)\b/i;
const STATUS_CODE_RE = /\b(?:http|status(?:\s+code)?)\s*[:(]?\s*([45]\d{2})\b/i;
const BARE_STATUS_RE = /^([45]\d{2})(?:\b|$)/;

export type LoadErrorScenario =
  | "upgrade"
  | "network"
  | "offline"
  | "server"
  | "forbidden"
  | "not-found"
  | "rate-limit"
  | "generic";

export interface LoadErrorCopy {
  title: string;
  message: string;
}

export const LOAD_ERROR_COPY: Record<LoadErrorScenario, LoadErrorCopy> = {
  upgrade: {
    title: "Feature updating",
    message:
      "This feature is being updated right now and cannot be used for a bit. Try again in a few seconds or minutes. If it stays like this for longer, please contact your provider.",
  },
  network: {
    title: "Cannot reach the server",
    message:
      "We could not reach the server right now. Check your connection and try again in a moment.",
  },
  offline: {
    title: "You are offline",
    message:
      "You appear to be offline. Your connection will resume automatically when you are back online.",
  },
  server: {
    title: "Something went wrong",
    message:
      "Something went wrong on our side while loading this screen. Try again in a moment.",
  },
  forbidden: {
    title: "No access",
    message:
      "You do not have access to this screen. Ask your workspace admin if you think this is a mistake.",
  },
  "not-found": {
    title: "Not found",
    message:
      "We could not find what you were looking for. It may have been moved or removed.",
  },
  "rate-limit": {
    title: "Too many requests",
    message: "Too many requests right now. Wait a few seconds and try again.",
  },
  generic: {
    title: "Could not load this screen",
    message: "Something interrupted loading this screen. Try again in a moment.",
  },
};

/**
 * Return the calm title and plain-English message for a load error scenario.
 */
export function getLoadErrorCopy(scenario: LoadErrorScenario): LoadErrorCopy {
  return LOAD_ERROR_COPY[scenario];
}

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

function isUpgradeError(errOrStatus: unknown): boolean {
  const text = readErrorText(errOrStatus);
  if (!text) return false;
  if (UPGRADE_ERROR_RE.test(text)) return true;
  if (typeof errOrStatus === "object" && errOrStatus !== null) {
    const name = (errOrStatus as { name?: unknown }).name;
    if (name === "ChunkLoadError") return true;
  }
  return false;
}

function isOfflineError(errOrStatus: unknown): boolean {
  const text = readErrorText(errOrStatus);
  if (text.length > 0 && OFFLINE_ERROR_RE.test(text)) return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const status = extractHttpStatus(errOrStatus);
    if (status === null && (isNetworkError(errOrStatus) || text.length === 0)) return true;
  }
  return false;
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
 * Classify a load failure into a user-facing scenario for friendly messaging
 * and themed illustration selection.
 */
export function classifyLoadErrorScenario(
  errOrStatus: unknown,
  statusOverride?: number | null,
): LoadErrorScenario {
  const status =
    typeof statusOverride === "number" && Number.isFinite(statusOverride)
      ? Math.trunc(statusOverride)
      : extractHttpStatus(errOrStatus);

  // Check upgrade/module errors before network because dynamic import failures contain "fetch".
  if (isUpgradeError(errOrStatus)) return "upgrade";

  if (status === 401 || status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 429) return "rate-limit";
  if (status === 408) return "network";
  if (status !== null && status >= 500) return "server";

  if (isOfflineError(errOrStatus)) return "offline";
  if (isTimeoutError(errOrStatus) || isNetworkError(errOrStatus)) return "network";

  return "generic";
}

/**
 * Convert a network failure, timeout, or HTTP error into a short plain-word
 * message suitable for compact inline display. Never exposes raw "Failed to fetch".
 */
export function formatLoadError(errOrStatus: unknown): string {
  if (isUpgradeError(errOrStatus)) return "This feature is being updated";
  const status = extractHttpStatus(errOrStatus);
  if (status === 401 || status === 403) return "You do not have access";
  if (status === 404) return "This item was not found";
  if (status === 429) return "Too many requests right now";
  if (status !== null && RETRYABLE_STATUSES.has(status)) return "The server did not answer";

  if (isTimeoutError(errOrStatus)) return "The server did not answer";
  if (isNetworkError(errOrStatus)) return "No internet connection";

  if (status !== null && status >= 500) return "The server did not answer";
  if (status !== null && status >= 400) return "Could not load this data";

  return "The server did not answer";
}

/**
 * True when a failed load may succeed on automatic retry (network, timeout,
 * 408, 429, or 500/502/503/504). False for client errors (400/401/403/404/422).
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
