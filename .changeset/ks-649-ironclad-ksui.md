---
"@kahitsan/ksui": minor
---

Harden shared async, table, modal, and live-event primitives and add `KeepAliveTabs`:

- `createSafeQuery`: add canonical value/key equality guard (`Object.is`, sorted arrays/objects/`Set`s, custom `key` option), `untrack()` fetcher execution, default in-flight request coalescing (`dedupeInFlight`), and a dev-mode loop circuit breaker while preserving loaded `data()` on errors.
- `DataTable`: enforce stale-response guards in both paginated and load-more modes, preserve previously loaded rows on refresh errors with a non-blocking inline retry banner, split cold loading from warm refreshing, and replace `"Loading..."` button copy.
- `ResourcePage`: abort superseded `openDetail` fetches with `AbortController` alongside the monotonic request token.
- `Modal`: export `ModalBodySkeleton` and wrap both `DialogModal` and `SheetModal` children in a local `ErrorBoundary` and `Suspense` fallback so modal errors or suspends never collapse ancestor boundaries.
- `useLiveEvents` / `useLiveResource`: support reactive `url: () => string` accessors (with plain string kept for backwards compatibility) so streams close and reconnect cleanly when the URL changes.
- `KeepAliveTabs`: add a new shared component that lazily mounts panels on first visit, preserves DOM nodes with `hidden` across tab switches, and remounts cleanly when `scopeKey` changes.
- Replace remaining literal loading ellipses in `ImageCropper`, `SearchableSelect`, and `BadgeSelect`.
