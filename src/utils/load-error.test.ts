import { describe, expect, it, vi } from "vitest";
import {
  LOAD_ERROR_COPY,
  classifyLoadErrorScenario,
  extractHttpStatus,
  formatLoadError,
  getLoadErrorCopy,
  isRetryableLoadError,
} from "./load-error";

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

  it("maps 401/403, 404, 429, and upgrade errors to plain words", () => {
    expect(formatLoadError(401)).toBe("You do not have access");
    expect(formatLoadError({ statusCode: 403 })).toBe("You do not have access");
    expect(formatLoadError(404)).toBe("This item was not found");
    expect(formatLoadError(new Error("HTTP 404"))).toBe("This item was not found");
    expect(formatLoadError(429)).toBe("Too many requests right now");
    expect(
      formatLoadError(
        'Failed to load plugin UI: plugin "finance" is not verified, so its screens cannot load here',
      ),
    ).toBe("This feature is being updated");
  });

  it("never leaks raw Failed to fetch", () => {
    const formatted = formatLoadError("Failed to fetch");
    expect(formatted.toLowerCase()).not.toContain("failed to fetch");
  });
});

describe("classifyLoadErrorScenario", () => {
  it("classifies upgrade/plugin/chunk errors before network", () => {
    expect(
      classifyLoadErrorScenario(
        'Failed to load plugin UI: plugin "finance" is not verified, so its screens cannot load here',
      ),
    ).toBe("upgrade");
    expect(
      classifyLoadErrorScenario(
        new TypeError("Failed to fetch dynamically imported module: https://example.com/a.js"),
      ),
    ).toBe("upgrade");
    expect(classifyLoadErrorScenario(new Error("Version mismatch"))).toBe("upgrade");
    const chunkErr = new Error("Loading chunk 42 failed.");
    chunkErr.name = "ChunkLoadError";
    expect(classifyLoadErrorScenario(chunkErr)).toBe("upgrade");
  });

  it("classifies HTTP statuses and explicit status override", () => {
    expect(classifyLoadErrorScenario(401)).toBe("forbidden");
    expect(classifyLoadErrorScenario(403)).toBe("forbidden");
    expect(classifyLoadErrorScenario(new Error("Denied"), 403)).toBe("forbidden");
    expect(classifyLoadErrorScenario(404)).toBe("not-found");
    expect(classifyLoadErrorScenario({ statusCode: 404 })).toBe("not-found");
    expect(classifyLoadErrorScenario(429)).toBe("rate-limit");
    expect(classifyLoadErrorScenario(408)).toBe("network");
    expect(classifyLoadErrorScenario(500)).toBe("server");
    expect(classifyLoadErrorScenario(502)).toBe("server");
    expect(classifyLoadErrorScenario(503)).toBe("server");
    expect(classifyLoadErrorScenario(new Error("boom"), 504)).toBe("server");
  });

  it("classifies offline vs network vs generic", () => {
    expect(classifyLoadErrorScenario(new Error("ERR_INTERNET_DISCONNECTED"))).toBe("offline");
    expect(classifyLoadErrorScenario("You appear to be offline")).toBe("offline");

    const onLineSpy = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    try {
      expect(classifyLoadErrorScenario(new TypeError("Failed to fetch"))).toBe("offline");
    } finally {
      onLineSpy.mockRestore();
    }

    const onlineSpy = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
    try {
      expect(classifyLoadErrorScenario(new TypeError("Failed to fetch"))).toBe("network");
      expect(classifyLoadErrorScenario("Request timed out")).toBe("network");
      expect(classifyLoadErrorScenario(new Error("Unexpected state"))).toBe("generic");
    } finally {
      onlineSpy.mockRestore();
    }
  });

  it("provides calm plain-English copy for every scenario", () => {
    expect(getLoadErrorCopy("upgrade").message).toBe(
      "This feature is being updated right now and cannot be used for a bit. Try again in a few seconds or minutes. If it stays like this for longer, please contact your provider.",
    );
    expect(getLoadErrorCopy("network").message).toBe(
      "We could not reach the server right now. Check your connection and try again in a moment.",
    );
    expect(getLoadErrorCopy("offline").message).toBe(
      "You appear to be offline. Your connection will resume automatically when you are back online.",
    );
    expect(getLoadErrorCopy("server").message).toBe(
      "Something went wrong on our side while loading this screen. Try again in a moment.",
    );
    expect(getLoadErrorCopy("forbidden").message).toBe(
      "You do not have access to this screen. Ask your workspace admin if you think this is a mistake.",
    );
    expect(getLoadErrorCopy("not-found").message).toBe(
      "We could not find what you were looking for. It may have been moved or removed.",
    );
    expect(getLoadErrorCopy("rate-limit").message).toBe(
      "Too many requests right now. Wait a few seconds and try again.",
    );
    expect(LOAD_ERROR_COPY.generic.message.length).toBeGreaterThan(10);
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
  it("returns true for network, timeout, 408, 429, and 5xx", () => {
    expect(isRetryableLoadError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isRetryableLoadError(new Error("Request timeout"))).toBe(true);
    for (const status of [408, 429, 500, 502, 503, 504]) {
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
