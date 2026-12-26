---
"@kahitsan/ksui": minor
---

Add local `<Suspense>` isolation (with optional `suspenseFallback` prop) to both `Modal` variants so suspended modal children never blank their parent page. Export `createSafeQuery`, a non-suspending SolidJS query utility with `AbortSignal`, debounce, `keepPreviousData`, optimistic `mutate()`, and `refetch()`. Update `ResourcePage.openDetail` to open its modal synchronously with a shimmer skeleton, discard stale responses, display a retryable danger alert on failure, and read `pageLength` and filter options reactively. Keep the selected account visible in `PaymentAccountPicker` while loading, and replace bare loading text in `MarkdownNotes` hover cards with a compact shimmer skeleton.
