---
"@kahitsan/ksui": patch
---

Unify interactive overlay positioning, dismissal, keyboard navigation, typeahead, roving focus, and 2D grid navigation behind internal Solid 1.9 behavior primitives (`src/behaviors/`) and add WAI-ARIA `checkPattern` tests across `ComboBox`, `Dropdown`, `SearchableSelect`, `BadgeSelect`, `ActionMenu`, `DatePicker`, `RadioCardGroup`, `SegmentedFilter`, and `Modal`. Fixes nested `<button>` markup in single-select `ComboBox`, upward popup flip anchoring, and adds `data-state` / `data-highlighted` attributes while keeping all existing props and `data-testid`s unchanged.
