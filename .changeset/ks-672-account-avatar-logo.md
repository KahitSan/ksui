---
"@kahitsan/ksui": patch
---

Stream private financial account logos via `/api/financial-accounts/:id/logo/raw` when `hasLogo` is true, preserve `hasLogo` in `accounts-index.tsx`, skip `/logo/raw` when `hasLogo` is false, and prevent permanently caching failed or pre-hydration empty indexes across workspace switches.
