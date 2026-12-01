---
"@kahitsan/ksui": patch
---

Unify interactive overlay positioning, dismissal, keyboard navigation, and typeahead behind internal Solid 1.9 behavior primitives (`src/behaviors/`) and add WAI-ARIA `checkPattern` tests across `ComboBox`, `Dropdown`, `SearchableSelect`, and `ActionMenu`. Fixes nested `<button>` markup in single-select `ComboBox`, upward popup flip anchoring, and adds `data-state` / `data-highlighted` attributes while keeping all existing props and `data-testid`s unchanged.
