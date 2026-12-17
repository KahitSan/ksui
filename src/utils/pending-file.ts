// Pre-upload pending file state — a file the user has picked or pasted but not
// yet uploaded. Extracted here so consumers share one canonical type + helpers.

/** A file the user picked or pasted but hasn't been uploaded yet. */
export interface PendingFile {
  id: string;
  file: File;
  previewUrl: string | null;
}

/** Structured details for a failed file upload, preserving the HTTP status and
 *  parsed server error payload (for example quota-exceeded responses). */
export interface UploadFileFailure {
  fileName: string;
  status: number | null;
  code?: string;
  error?: string;
  usedBytes?: number;
  limitBytes?: number;
  requestedBytes?: number;
  body?: Record<string, unknown>;
}

let _counter = 0;

/** Wrap a picked/pasted File into a PendingFile with a stable id and optional
 *  image preview URL. Must be called from the client (browser) — relies on
 *  URL.createObjectURL. */
export function createPendingFile(file: File): PendingFile {
  const isImage = file.type.startsWith("image/");
  return {
    id: `pf-${++_counter}-${Date.now()}`,
    file,
    previewUrl: isImage ? URL.createObjectURL(file) : null,
  };
}

/** Release the object URL held by a pending file. Call when the file is removed
 *  from the list or after upload completes. */
export function revokePendingFile(pf: PendingFile): void {
  if (pf.previewUrl) URL.revokeObjectURL(pf.previewUrl);
}

/** Extra fetch() init and error hooks layered onto every upload request. */
export interface UploadPendingFilesOptions {
  headers?: Record<string, string>;
  /** Invoked for each failed file with HTTP status and parsed JSON body. */
  onFileError?: (failure: UploadFileFailure) => void;
}

async function parseFailureBody(res: Response): Promise<Record<string, unknown> | undefined> {
  if (typeof res.json !== "function") return undefined;
  try {
    const parsed: unknown = await res.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Non-JSON error body — fall back to status only.
  }
  return undefined;
}

function buildFailure(
  fileName: string,
  status: number | null,
  body?: Record<string, unknown>,
): UploadFileFailure {
  const failure: UploadFileFailure = { fileName, status };
  if (!body) return failure;
  failure.body = body;
  if (typeof body.code === "string") failure.code = body.code;
  if (typeof body.error === "string") failure.error = body.error;
  if (typeof body.usedBytes === "number" && Number.isFinite(body.usedBytes)) {
    failure.usedBytes = body.usedBytes;
  }
  if (typeof body.limitBytes === "number" && Number.isFinite(body.limitBytes)) {
    failure.limitBytes = body.limitBytes;
  }
  if (typeof body.requestedBytes === "number" && Number.isFinite(body.requestedBytes)) {
    failure.requestedBytes = body.requestedBytes;
  }
  return failure;
}

/** Upload each pending file to the multipart attachment route, returning
 *  structured failure objects (status, code, error, quota bytes) for any file
 *  that failed while continuing through the remaining files. */
export async function uploadPendingFilesDetailed(
  transactionId: number,
  files: PendingFile[],
  opts: UploadPendingFilesOptions = {},
): Promise<UploadFileFailure[]> {
  const failures: UploadFileFailure[] = [];
  for (const pf of files) {
    try {
      const fd = new FormData();
      fd.append("file", pf.file, pf.file.name);
      const res = await fetch(`/api/transactions/${transactionId}/attachments`, {
        method: "POST",
        credentials: "include",
        headers: opts.headers,
        body: fd,
      });
      if (!res.ok) {
        const body = await parseFailureBody(res);
        const failure = buildFailure(
          pf.file.name,
          typeof res.status === "number" ? res.status : null,
          body,
        );
        failures.push(failure);
        opts.onFileError?.(failure);
      }
    } catch {
      const failure: UploadFileFailure = { fileName: pf.file.name, status: null };
      failures.push(failure);
      opts.onFileError?.(failure);
    }
  }
  return failures;
}

/** Upload each pending file to the multipart attachment route. Best-effort per
 *  file: a failed upload doesn't stop the rest. Returns the file names that
 *  failed; pass `opts.onFileError` or use `uploadPendingFilesDetailed` to read
 *  structured server error bodies (e.g. 409 quota responses). */
export async function uploadPendingFiles(
  transactionId: number,
  files: PendingFile[],
  opts: UploadPendingFilesOptions = {},
): Promise<string[]> {
  const failures = await uploadPendingFilesDetailed(transactionId, files, opts);
  return failures.map((f) => f.fileName);
}
