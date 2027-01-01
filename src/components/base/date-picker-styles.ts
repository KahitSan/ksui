export const DATEPICKER_STYLE_ID = "ksui-datepicker-style";

export const DATEPICKER_CSS = `
.ksui-datepicker{position:relative;display:flex;align-items:center;gap:0.25rem;}
.ksui-datepicker-trigger{display:inline-flex;cursor:pointer;align-items:center;gap:0.5rem;white-space:nowrap;border-radius:0.5rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.5rem 0.75rem;font-size:0.75rem;line-height:1rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));transition:color 0.15s ease,background-color 0.15s ease,border-color 0.15s ease;}
.ksui-datepicker-trigger:hover:not(:disabled){color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-trigger:disabled{cursor:not-allowed;opacity:0.5;}
.ksui-datepicker-trigger-active{border-color:var(--ksui-dp-trigger-active-border,color-mix(in srgb, var(--ks-primary, #c9a961) 40%, transparent));background:var(--ksui-dp-trigger-active-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));color:var(--ksui-dp-trigger-active-text,var(--ks-accent,#fbbf24));}
.ksui-datepicker-clear-btn{border-radius:0.25rem;padding:0.25rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));background:transparent;border:0;cursor:pointer;display:inline-flex;transition:color 0.15s ease,background-color 0.15s ease;}
.ksui-datepicker-clear-btn:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-backdrop{position:fixed;inset:0;z-index:59;background:var(--ks-overlay,rgba(0,0,0,0.7));backdrop-filter:blur(2px);}
.ksui-datepicker-popover{position:fixed;z-index:60;overflow-y:auto;border-radius:0.75rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);}
.ksui-datepicker-section{padding:0.75rem;}
.ksui-datepicker-section-bordered{border-bottom:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.75rem;}
.ksui-datepicker-input{width:100%;border-radius:0.5rem;border:1px solid var(--ksui-dp-input-border,color-mix(in srgb, var(--ks-border-strong, #3f3f46) 50%, transparent));background:var(--ksui-dp-input-bg,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;font-size:0.875rem;line-height:1.25rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));outline:none;transition:border-color 0.15s ease;}
.ksui-datepicker-input::placeholder{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-input:focus{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 50%, transparent));}
.ksui-datepicker-range-row{display:flex;align-items:center;gap:0.5rem;}
.ksui-datepicker-range-input{flex:1 1 0%;}
.ksui-datepicker-range-input-active{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 50%, transparent));}
.ksui-datepicker-range-sep{font-size:0.75rem;color:var(--ksui-dt-faint,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-preview{margin-top:0.5rem;display:flex;align-items:center;gap:0.5rem;font-size:0.75rem;}
.ksui-datepicker-preview-chip{border-radius:0.25rem;background:var(--ksui-dp-preview-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));padding:0.125rem 0.5rem;color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-preview-hint{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-quick{display:flex;gap:0.375rem;border-bottom:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;}
.ksui-datepicker-quick-btn{border-radius:0.375rem;padding:0.25rem 0.5rem;font-size:0.75rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));background:transparent;border:0;cursor:pointer;transition:background-color 0.15s ease,color 0.15s ease;}
.ksui-datepicker-quick-btn:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-quick-btn-active{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 20%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-quick-btn-active:hover{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 20%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-nav{margin-bottom:0.5rem;display:flex;align-items:center;justify-content:space-between;}
.ksui-datepicker-nav-btn{border-radius:0.25rem;padding:0.25rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));background:transparent;border:0;cursor:pointer;display:inline-flex;transition:background-color 0.15s ease,color 0.15s ease;}
.ksui-datepicker-nav-btn:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-month-label{font-size:0.875rem;font-weight:500;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-dow{margin-bottom:0.25rem;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;font-size:0.75rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-dow span{padding:0.25rem 0;}
.ksui-datepicker-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;}
.ksui-datepicker-cell{border-radius:0.25rem;padding:0.375rem 0;text-align:center;font-size:0.75rem;color:var(--ksui-dp-cell-text,var(--ks-fg,#ffffff));background:transparent;border:0;cursor:pointer;transition:background-color 0.15s ease,color 0.15s ease;}
.ksui-datepicker-cell:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-cell-out{color:var(--ksui-dp-cell-out,var(--ks-border-strong,#3f3f46));}
.ksui-datepicker-cell-out:hover{background:var(--ksui-dp-preview-bg,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-cell-today{font-weight:500;color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-cell-selected{background:var(--ksui-dp-sel-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 25%, transparent));font-weight:500;color:var(--ksui-dt-accent,var(--ks-accent-selected-fg,#fbbf24));}
.ksui-datepicker-cell-selected:hover{background:var(--ksui-dp-sel-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 25%, transparent));color:var(--ksui-dt-accent,var(--ks-accent-selected-fg,#fbbf24));}
.ksui-datepicker-cell-preview{background:var(--ksui-dp-preview-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));font-weight:500;color:var(--ksui-dp-accent-soft,var(--ks-accent-selected-fg,#fcd34d));}
.ksui-datepicker-cell-range-end{background:var(--ksui-dp-range-end-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 25%, transparent));font-weight:500;color:var(--ksui-dp-accent-soft,var(--ks-accent-selected-fg,#fcd34d));}
.ksui-datepicker-cell-range-end:hover{background:var(--ksui-dp-range-end-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 25%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-selected-fg,#fcd34d));}
.ksui-datepicker-cell-in-range{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 15%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-selected-fg,#fcd34d));}
.ksui-datepicker-cell-in-range:hover{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 15%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-selected-fg,#fcd34d));}
.ksui-datepicker-cell-range-preview{background:var(--ksui-dp-preview-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-selected-fg,#fcd34d));}
.ksui-datepicker-toggle-row{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;font-size:0.75rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-switch{position:relative;height:1rem;width:1.75rem;border-radius:9999px;padding:0.125rem;border:0;cursor:pointer;background:var(--ksui-dp-toggle-off,var(--ks-border-strong,#3f3f46));transition:background-color 0.15s ease;}
.ksui-datepicker-switch-on{background:var(--ksui-dp-toggle-on,color-mix(in srgb, var(--ks-primary, #c9a961) 80%, transparent));}
.ksui-datepicker-switch-knob{display:block;height:0.75rem;width:0.75rem;border-radius:9999px;background:#ffffff;transition:transform 0.15s ease;transform:translateX(0);}
.ksui-datepicker-switch-on .ksui-datepicker-switch-knob{transform:translateX(0.75rem);}
.ksui-datepicker-time-row{border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;}
.ksui-datepicker-time-inner{display:flex;align-items:center;gap:0.5rem;}
.ksui-datepicker-time-icon{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));display:inline-flex;}
.ksui-datepicker-time-input{flex:1 1 0%;border-radius:0.25rem;border:1px solid var(--ksui-dp-input-border,color-mix(in srgb, var(--ks-border-strong, #3f3f46) 50%, transparent));background:var(--ksui-dp-input-bg,var(--ks-border,rgba(39,39,42,0.5)));padding:0.25rem 0.5rem;font-size:0.75rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));outline:none;transition:border-color 0.15s ease;}
.ksui-datepicker-time-input::placeholder{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-time-input:focus{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 50%, transparent));}
.ksui-datepicker-time-input-invalid{border-color:var(--ksui-dp-danger-border,color-mix(in srgb, var(--ks-danger, #ef4444) 50%, transparent));}
.ksui-datepicker-time-clear{border-radius:0.25rem;padding:0.125rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));background:transparent;border:0;cursor:pointer;display:inline-flex;}
.ksui-datepicker-time-clear:hover{color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-time-error{margin-top:0.25rem;font-size:0.75rem;color:var(--ksui-dp-danger,var(--ks-danger-fg,#f87171));}
.ksui-datepicker-footer{display:flex;align-items:center;justify-content:flex-end;border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;}
.ksui-datepicker-footer-clear{font-size:0.75rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));background:transparent;border:0;cursor:pointer;transition:color 0.15s ease;}
.ksui-datepicker-footer-clear:hover{color:var(--ksui-dp-danger,var(--ks-danger-fg,#f87171));}
`;
