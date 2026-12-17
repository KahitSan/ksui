// uploadPendingFiles: per-file best-effort POST to the standard attachment
// route, returning failed names and surfacing structured server error bodies.
import { describe, expect, it, vi, afterEach } from "vitest";
import {
  uploadPendingFiles,
  uploadPendingFilesDetailed,
  type PendingFile,
  type UploadFileFailure,
} from "./pending-file";

function pf(name: string): PendingFile {
  return { id: name, file: new File(["x"], name), previewUrl: null };
}

describe("uploadPendingFiles", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs each file to the transaction's attachments route with credentials included", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    const failed = await uploadPendingFiles(42, [pf("receipt.jpg")]);

    expect(failed).toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/transactions/42/attachments",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
  });

  it("layers caller-supplied headers onto the request", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await uploadPendingFiles(42, [pf("receipt.jpg")], {
      headers: { "X-Tenant-Id": "7" },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/transactions/42/attachments",
      expect.objectContaining({ headers: { "X-Tenant-Id": "7" } }),
    );
  });

  it("collects failed file names without aborting the remaining uploads", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    const failed = await uploadPendingFiles(42, [pf("a.jpg"), pf("b.jpg"), pf("c.jpg")]);

    expect(failed).toEqual(["a.jpg", "b.jpg"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("surfaces structured 409 quota error bodies via onFileError and uploadPendingFilesDetailed", async () => {
    const quotaBody = {
      code: "STORAGE_QUOTA_EXCEEDED",
      error: "Storage limit reached (98.4 MB / 100 MB).",
      usedBytes: 103179878,
      limitBytes: 104857600,
      requestedBytes: 2097152,
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: vi.fn().mockResolvedValue(quotaBody),
    });
    vi.stubGlobal("fetch", fetchMock);

    const seen: UploadFileFailure[] = [];
    const failedNames = await uploadPendingFiles(42, [pf("receipt.jpg")], {
      onFileError: (f) => seen.push(f),
    });

    expect(failedNames).toEqual(["receipt.jpg"]);
    expect(seen).toEqual([
      {
        fileName: "receipt.jpg",
        status: 409,
        code: "STORAGE_QUOTA_EXCEEDED",
        error: "Storage limit reached (98.4 MB / 100 MB).",
        usedBytes: 103179878,
        limitBytes: 104857600,
        requestedBytes: 2097152,
        body: quotaBody,
      },
    ]);

    const detailed = await uploadPendingFilesDetailed(42, [pf("receipt.jpg")]);
    expect(detailed[0]?.code).toBe("STORAGE_QUOTA_EXCEEDED");
    expect(detailed[0]?.usedBytes).toBe(103179878);
    expect(detailed[0]?.limitBytes).toBe(104857600);
  });
});
