import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-datatable-style";

const DATATABLE_CSS = `
.ksui-datatable{background:var(--ksui-dt-card-bg,var(--ks-overlay-surface,#18181b));border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));border-radius:var(--ksui-dt-radius,0.625rem);color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));box-shadow:var(--ks-shadow-md,0 4px 12px rgba(0,0,0,0.5));}
.ksui-datatable-header{display:flex;flex-wrap:wrap;align-items:center;gap:0.75rem;border-bottom:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.75rem 0.875rem;}
.ksui-datatable-filters-inline{display:none;flex:1 1 0%;}
.ksui-datatable-filters-mobile{display:block;flex:1 1 0%;}
@media (min-width:768px){.ksui-datatable-filters-inline{display:block;}.ksui-datatable-filters-mobile{display:none;}}
.ksui-datatable-spacer{flex:1 1 0%;}
.ksui-datatable-controls{display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;max-width:100%;min-width:0;}
.ksui-datatable-filter-toggle-wrap{position:relative;}
.ksui-datatable-filter-toggle{display:inline-flex;cursor:pointer;align-items:center;gap:0.5rem;border-radius:0.5rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.5rem 0.75rem;font-size:0.75rem;line-height:1rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));transition:color 0.15s ease;}
.ksui-datatable-filter-toggle:hover{color:var(--ksui-dt-fg-strong,var(--ks-fg,#ffffff));}
.ksui-datatable-filter-backdrop{position:fixed;inset:0;z-index:59;background:var(--ks-overlay,rgba(0,0,0,0.7));backdrop-filter:blur(2px);}
.ksui-datatable-filter-menu{position:fixed;z-index:60;overflow-y:auto;border-radius:0.5rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.75rem;box-shadow:var(--ks-shadow-lg,0 12px 32px rgba(0,0,0,0.6));}
.ksui-datatable-filters-open{display:block;flex:1 1 0%;min-width:0;}
.ksui-datatable-select{border-radius:0.375rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.5rem;font-size:0.75rem;line-height:1rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));}
.ksui-datatable-search-wrap{position:relative;flex:1 1 10rem;min-width:0;}
.ksui-datatable-search-icon{position:absolute;left:0.75rem;top:50%;transform:translateY(-50%);color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));pointer-events:none;}
.ksui-datatable-search-input{width:100%;border-radius:0.5rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.5rem 1rem 0.5rem 2.25rem;font-size:0.875rem;line-height:1.25rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));outline:none;transition:border-color 0.15s ease;}
.ksui-datatable-search-input::placeholder{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datatable-search-input:focus{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 40%, transparent));}
@media (min-width:640px){.ksui-datatable-search-wrap{flex:0 0 auto;}.ksui-datatable-search-input{width:18rem;}}
.ksui-datatable-scroll{overflow-x:auto;transition:opacity 0.15s ease;}
.ksui-datatable-table{width:100%;text-align:left;font-size:0.78125rem;line-height:1.3;border-collapse:collapse;}
.ksui-datatable-thead{border-bottom:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-thead-bg,color-mix(in srgb, var(--ks-fg, #ffffff) 3%, transparent));font-family:var(--ks-font-mono,ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace);font-size:0.65625rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datatable-th{padding:0.5625rem 0.875rem;background:var(--ksui-dt-thead-bg,color-mix(in srgb, var(--ks-fg, #ffffff) 3%, transparent));white-space:nowrap;}
.ksui-datatable-th-num{text-align:right;}
.ksui-datatable-th-sortable{cursor:pointer;transition:color 0.15s ease;}
.ksui-datatable-th-sortable:hover{color:var(--ksui-dt-text-strong,var(--ks-fg,#ffffff));}
.ksui-datatable-th-inner{display:inline-flex;align-items:center;}
.ksui-datatable-sort-icon{margin-left:0.25rem;display:inline-flex;color:var(--ksui-dt-faint,var(--ks-fg-subtle,#71717a));}
.ksui-datatable-row{border-top:1px solid var(--ksui-dt-row-border,var(--ks-border-subtle,rgba(39,39,42,0.25)));transition:background-color 0.15s ease;}
.ksui-datatable-row:hover{background-color:var(--ksui-dt-row-hover,var(--ks-border,rgba(39,39,42,0.5)));}
.ksui-datatable-row-clickable{cursor:pointer;}
.ksui-datatable-row-clickable:active{background-color:var(--ksui-dt-row-active,color-mix(in srgb, var(--ks-border-strong, #3f3f46) 70%, transparent));}
.ksui-datatable-td{padding:0.5rem 0.875rem;vertical-align:middle;white-space:nowrap;}
.ksui-datatable-td-expandable{max-width:26rem;vertical-align:top;}
.ksui-datatable-td-expandable:has(.ksui-expandable-cell[data-expanded="true"]){white-space:normal;word-break:break-word;}
.ksui-datatable-td-num{font-family:var(--ks-font-mono,ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap;color:var(--ksui-dt-text-strong,var(--ks-fg,#ffffff));}
.ksui-datatable-code{display:block;font-family:var(--ks-font-mono,ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace);font-size:0.71875rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34ch;}
.ksui-datatable-badge{display:inline-block;font-family:var(--ks-font-mono,ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace);font-size:0.625rem;padding:0.125rem 0.4375rem;border-radius:0.3125rem;letter-spacing:0.02em;background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));}
.ksui-datatable-badge-ok{background:var(--ksui-dt-good-bg,color-mix(in srgb, var(--ks-success-fg, #34d399) 14%, transparent));color:var(--ksui-dt-good,var(--ks-success-fg,#34d399));}
.ksui-datatable-badge-warn{background:var(--ksui-dt-accent-bg,color-mix(in srgb, var(--ks-accent, #fbbf24) 20%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datatable-badge-danger{background:var(--ksui-dt-danger-bg,color-mix(in srgb, var(--ks-danger-fg, #f87171) 14%, transparent));color:var(--ksui-dt-danger,var(--ks-danger-fg,#f87171));}
.ksui-datatable-expansion-row{border-top:1px solid var(--ksui-dt-row-border,var(--ks-border-subtle,rgba(39,39,42,0.25)));background-color:var(--ksui-dt-expansion-bg,color-mix(in srgb, var(--ks-bg, #0a0a0a) 40%, transparent));}
.ksui-datatable-expansion-td{padding:0;}
.ksui-datatable-skeleton{height:1rem;width:100%;border-radius:0.25rem;background:var(--ksui-dt-skeleton,var(--ks-border,rgba(39,39,42,0.5)));animation:ksuiDatatablePulse 1.5s cubic-bezier(0.4,0,0.6,1) infinite;}
@keyframes ksuiDatatablePulse{0%,100%{opacity:1;}50%{opacity:0.5;}}
.ksui-datatable-empty{padding:3rem 1rem;text-align:center;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datatable-footer{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.625rem 0.875rem;}
.ksui-datatable-info{font-size:0.75rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datatable-showmore{border-radius:0.5rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.5rem 1rem;font-size:0.75rem;font-weight:500;color:var(--ksui-dt-text-strong,var(--ks-fg,#ffffff));transition:border-color 0.15s ease,color 0.15s ease;cursor:pointer;}
.ksui-datatable-showmore:hover:not(:disabled){border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 40%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datatable-showmore:disabled{cursor:not-allowed;opacity:0.5;}
.ksui-datatable-pager{display:flex;align-items:center;gap:0.25rem;}
.ksui-datatable-pager-arrow{border-radius:0.25rem;padding:0.375rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));transition:background-color 0.15s ease,color 0.15s ease;background:transparent;border:0;cursor:pointer;display:inline-flex;}
.ksui-datatable-pager-arrow:hover:not(:disabled){background-color:var(--ksui-dt-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg-strong,var(--ks-fg,#ffffff));}
.ksui-datatable-pager-arrow:disabled{cursor:not-allowed;opacity:0.3;}
.ksui-datatable-pager-num{border-radius:0.25rem;padding:0.25rem 0.625rem;font-size:0.75rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));transition:background-color 0.15s ease,color 0.15s ease;background:transparent;border:0;cursor:pointer;}
.ksui-datatable-pager-num:hover{background-color:var(--ksui-dt-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg-strong,var(--ks-fg,#ffffff));}
.ksui-datatable-pager-num-active{background-color:var(--ksui-dt-accent-bg,color-mix(in srgb, var(--ks-accent, #fbbf24) 20%, transparent));font-weight:500;color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datatable-pager-num-active:hover{background-color:var(--ksui-dt-accent-bg,color-mix(in srgb, var(--ks-accent, #fbbf24) 20%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datatable-pager-ellipsis{padding:0 0.375rem;font-size:0.75rem;color:var(--ksui-dt-faint,var(--ks-fg-subtle,#71717a));}
.ksui-datatable-error-banner{display:flex;align-items:center;justify-content:space-between;gap:0.75rem;padding:0.5rem 0.875rem;border-bottom:1px solid var(--ks-danger-border,color-mix(in srgb,var(--ks-danger,#ef4444) 30%,transparent));background:var(--ks-danger-bg,rgba(239,68,68,0.12));color:var(--ks-danger-fg,#f87171);font-size:0.75rem;line-height:1rem;}
.ksui-datatable-error-text{min-width:0;flex:1 1 auto;}
.ksui-datatable-retry-btn{flex:none;border:0;background:transparent;padding:0.125rem 0.375rem;border-radius:0.25rem;font-size:0.75rem;font-weight:600;color:var(--ks-danger-fg,#f87171);cursor:pointer;text-decoration:underline;text-underline-offset:2px;}
.ksui-datatable-retry-btn:hover{background:color-mix(in srgb,var(--ks-danger,#ef4444) 14%,transparent);}
.ksui-datatable-retry-btn:focus-visible{outline:2px solid var(--ks-focus-ring,#c9a961);outline-offset:1px;}
`;

export function ensureDataTableStyle(): void {
  injectCSS(STYLE_ID, DATATABLE_CSS);
}
