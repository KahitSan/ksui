---
"@kahitsan/ksui": patch
---

Portal `Modal` dialog and sheet overlays to `document.body` so parent DOM reconciliation never evicts an open `<dialog>` from the top layer or clips backdrop dim/blur, and add a leading danger icon and `--ks-danger-border` fallback to `FormErrorBanner`.
