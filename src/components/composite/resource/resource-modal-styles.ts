// Runtime-injected layout styles for ResourcePage create and detail modals so
// sticky header/body/footer flex sizing and responsive 2-column grids work even
// in consumers that do not process ksui source files through Tailwind.
import { injectCSS } from "../../../utils/inject-css";

const STYLE_ID = "ksui-resource-modal-style";
const STYLE_CSS = `
.ksui-resource-modal-shell{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow:hidden;}
.ksui-resource-form{display:flex;flex-direction:column;gap:1rem;}
.ksui-resource-form-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:1rem;}
.ksui-resource-field-cell{min-width:0;}
.ksui-resource-input{width:100%;min-width:0;box-sizing:border-box;border-radius:0.5rem;border:1px solid var(--ks-border,rgba(39,39,42,0.5));background:var(--ks-input-bg,#18181b);color:var(--ks-fg,#ffffff);padding:0.5rem 0.75rem;font-size:0.875rem;line-height:1.25rem;}
.ksui-resource-input:focus-visible{outline:2px solid var(--ks-focus-ring,#c9a961);outline-offset:1px;}
.ksui-resource-alert{display:flex;align-items:flex-start;gap:0.5rem;border-radius:0.375rem;border:1px solid var(--ks-danger-border,color-mix(in srgb,var(--ks-danger,#ef4444) 35%,transparent));background:var(--ks-danger-bg,rgba(239,68,68,0.12));padding:0.5rem 0.75rem;font-size:0.875rem;color:var(--ks-danger-fg,#f87171);}
.ksui-resource-alert--row{justify-content:space-between;gap:0.75rem;padding:0.625rem 0.75rem;}
.ksui-resource-detail{display:flex;flex-direction:column;gap:1.25rem;}
.ksui-resource-detail-identity{display:flex;align-items:center;justify-content:space-between;gap:0.75rem;border-bottom:1px solid var(--ks-border,rgba(39,39,42,0.5));padding-bottom:1rem;}
.ksui-resource-detail-identity__left{display:flex;align-items:center;gap:0.75rem;min-width:0;}
.ksui-resource-detail-avatar{width:2.5rem;height:2.5rem;flex:none;overflow:hidden;border-radius:9999px;display:flex;align-items:center;justify-content:center;}
.ksui-resource-detail-avatar img,.ksui-resource-detail-avatar svg{width:100%;height:100%;display:block;}
.ksui-resource-detail-title{margin:0;font-size:1rem;line-height:1.5rem;font-weight:600;color:var(--ks-fg,#ffffff);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ksui-resource-detail-subtitle{margin:0.125rem 0 0;font-size:0.75rem;line-height:1rem;color:var(--ks-fg-muted,#a1a1aa);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ksui-resource-detail-grid{margin:0;display:grid;grid-template-columns:minmax(0,1fr);gap:1rem 1.5rem;}
.ksui-resource-detail-item{min-width:0;border-bottom:1px solid var(--ks-border,rgba(39,39,42,0.5));padding-bottom:0.625rem;}
.ksui-resource-detail-label{font-size:0.6875rem;line-height:1rem;font-weight:500;text-transform:uppercase;letter-spacing:0.05em;color:var(--ks-fg-muted,#a1a1aa);}
.ksui-resource-detail-value{margin:0.25rem 0 0;font-size:0.875rem;line-height:1.25rem;color:var(--ks-fg,#ffffff);word-break:break-word;}
.ksui-resource-detail-empty{color:var(--ks-fg-subtle,#71717a);}
.ksui-modal-footer.ksui-resource-footer-between{justify-content:space-between;}
.ksui-resource-footer-group{display:flex;align-items:center;gap:0.5rem;min-width:0;}
.ksui-resource-footer-end{display:flex;width:100%;justify-content:flex-end;gap:0.5rem;}
.ksui-resource-footer-actions{display:flex;align-items:center;gap:0.5rem;flex:none;}
.ksui-resource-footer-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.5rem;border-radius:0.25rem;padding:0.5rem 1rem;font-size:0.875rem;line-height:1.25rem;font-weight:500;cursor:pointer;white-space:nowrap;}
.ksui-resource-footer-btn--ghost{background:transparent;border:1px solid transparent;color:var(--ks-fg-muted,#a1a1aa);}
.ksui-resource-footer-btn--danger{background:transparent;border:1px solid transparent;color:var(--ks-danger-fg,#f87171);}
.ksui-resource-footer-btn--primary{background:color-mix(in srgb,var(--ks-primary,#c9a961) 20%,transparent);border:1px solid color-mix(in srgb,var(--ks-primary,#c9a961) 60%,transparent);color:var(--ks-accent,#fbbf24);}
@media (min-width:640px){
  .ksui-resource-form-grid{grid-template-columns:repeat(2,minmax(0,1fr));}
  .ksui-resource-detail-grid{grid-template-columns:repeat(2,minmax(0,1fr));}
  .ksui-resource-span-2{grid-column:span 2 / span 2;}
}
`;

export function ensureResourceModalStyles(): void {
  injectCSS(STYLE_ID, STYLE_CSS);
}
