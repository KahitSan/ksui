import { describe, expect, it } from "vitest";
import { extractHttpStatus, formatLoadError, isRetryableLoadError } from "./load-error";

describe("formatLoadError", () => {
  it("maps network and Failed to fetch errors to plain words", () => {
    expect(formatLoadError(new TypeError("Failed to fetch"))).toBe("No internet connection");
    expect(formatLoadError(new Error("TypeError: Failed to fetch"))).toBe("No internet connection");
    expect(formatLoadError("Load failed")).toBe("No internet connection");
    expect(formatLoadError(new Error("NetworkError when attempting to fetch resource"))).toBe(
      "No internet connection",
    );
  });

  it("maps timeout and 5xx errors to server did not answer", () => {
    const abort = new Error("aborted");
    abort.name = "AbortError";
    expect(formatLoadError(abort)).toBe("The server did not answer");
    expect(formatLoadError("Request timed out")).toBe("The server did not answer");
    for (const status of [408, 500, 502, 503, 504]) {
      expect(formatLoadError(status)).toBe("The server did not answer");
      expect(formatLoadError({ status })).toBe("The server did not answer");
      expect(formatLoadError(new Error(`HTTP ${status}`))).toBe("The server did not answer");
    }
  });

  it("maps 401/403 and 404 to plain words", () => {
    expect(formatLoadError(401)).toBe("You do not have access");
    expect(formatLoadError({ statusCode: 403 })).toBe("You do not have access");
    expect(formatLoadError(404)).toBe("This item was not found");
    expect(formatLoadError(new Error("HTTP 404"))).toBe("This item was not found");
  });

  it("never leaks raw Failed to fetch", () => {
    const formatted = formatLoadError("Failed to fetch");
    expect(formatted.toLowerCase()).not.toContain("failed to fetch");
  });
});

describe("extractHttpStatus", () => {
  it("extracts numeric status from common shapes", () => {
    expect(extractHttpStatus(503)).toBe(503);
    expect(extractHttpStatus({ status: 401 })).toBe(401);
    expect(extractHttpStatus({ statusCode: 422 })).toBe(422);
    expect(extractHttpStatus({ response: { status: 502 } })).toBe(502);
    expect(extractHttpStatus(new Error("HTTP 504 Gateway Timeout"))).toBe(504);
    expect(extractHttpStatus("404 Not Found")).toBe(404);
    expect(extractHttpStatus(new Error("boom"))).toBeNull();
  });
});

describe("isRetryableLoadError", () => {
  it("returns true for network, timeout, 408, and 5xx", () => {
    expect(isRetryableLoadError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isRetryableLoadError(new Error("Request timeout"))).toBe(true);
    for (const status of [408, 500, 502, 503, 504]) {
      expect(isRetryableLoadError(status)).toBe(true);
      expect(isRetryableLoadError({ status })).toBe(true);
    }
  });

  it("returns false for 400, 401, 403, 404, 422", () => {
    for (const status of [400, 401, 403, 404, 422]) {
      expect(isRetryableLoadError(status)).toBe(false);
      expect(isRetryableLoadError({ status })).toBe(false);
      expect(isRetryableLoadError(new Error(`HTTP ${status}`))).toBe(false);
    }
  });
});
