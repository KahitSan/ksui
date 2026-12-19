---
"@kahitsan/ksui": minor
---

Add centered illustrated `LoadErrorState` page variant, theme-aware `LoadErrorIllustration` SVG art for all error scenarios (`upgrade`, `network`, `offline`, `server`, `forbidden`, `not-found`, `rate-limit`, `generic`), `classifyLoadErrorScenario` / `getLoadErrorCopy` helpers, optional `secondaryAction`, and collapsible `technicalDetails`. Preserves backward-compatible `compact` / `variant="inline"` layout and existing `formatLoadError` strings. Refs KS-441.
