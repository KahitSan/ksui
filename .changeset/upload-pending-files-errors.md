---
"@kahitsan/ksui": minor
---

Extend `uploadPendingFiles()` with an optional `onFileError` callback and export `uploadPendingFilesDetailed()` + `UploadFileFailure` so callers can inspect structured server error payloads (such as 409 quota responses) without breaking existing `string[]` callers.
