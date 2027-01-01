---
"@kahitsan/ksui": patch
---

Allow same-origin and opaque test-stub `blob:` URLs in `AccountAvatar` user variant `image` prop (fixing dashboard form account picker pictures). Reject cross-origin and nested-scheme `blob:` URLs while keeping `buildLogoSrc` strictly limited to `http:`, `https:`, and relative paths.
