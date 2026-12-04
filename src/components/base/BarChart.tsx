// BarChart draws one series as vertical bars. Purely presentational: the caller
// supplies the points, an accessible name and the number formatters. Every label
// renders as text.
import { For, Show } from "solid-js";
import { injectCSS } from "../../utils/inject-css";

export interface BarChartPoint {
  label: string;
  value: number;
}

export interface BarChartProps {
  points: readonly BarChartPoint[];
  /** Accessible name of the chart. */
  label: string;
  /** Full value, used in the list, the tooltip and for screen readers. */
  format?: (value: number) => string;
  /** Short value shown above a bar. Defaults to `format`. */
  formatShort?: (value: number) => string;
  /** Text of the control that opens the list of all values. */
  allValuesLabel?: string;
  emptyText?: string;
}

/** Above this many bars a caption for each one no longer fits. */
const CAPTIONED = 8;

const STYLE_ID = "ksui-bar-chart-styles";
const FG = "var(--ksui-bar-chart-fg,var(--ks-fg,#ffffff))";
const MUTED = "var(--ksui-bar-chart-muted,var(--ks-fg-muted,#a1a1aa))";
const BAR = "var(--ksui-bar-chart-bar,var(--ks-accent,#fbbf24))";
const LINE = "var(--ksui-bar-chart-line,var(--ks-border,rgba(39,39,42,0.5)))";
const STYLE_CSS = `
.ksui-bar-chart{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;overflow-wrap:anywhere}
.ksui-bar-chart ul{list-style:none;margin:0;padding:0}
.ksui-bar-chart-empty,.ksui-bar-chart-ends{font-size:11px;color:${MUTED}}
.ksui-bar-chart .ksui-bar-chart-bars{display:flex;gap:6px;align-items:stretch}
.ksui-bar-chart .ksui-bar-chart-dense{gap:2px}
.ksui-bar-chart-bars>li{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;text-align:center;font-size:10px;color:${MUTED}}
.ksui-bar-chart-value,.ksui-bar-chart-label{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.ksui-bar-chart-value{color:${FG};font-variant-numeric:tabular-nums}
.ksui-bar-chart-track{position:relative;height:var(--ksui-bar-chart-height,120px)}
.ksui-bar-chart-track>i{position:absolute;left:50%;translate:-50% 0;width:min(100%,44px);min-height:1px;border-radius:2px;background:${BAR}}
.ksui-bar-chart-sr,.ksui-bar-chart-dense .ksui-bar-chart-label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ksui-bar-chart-dense .ksui-bar-chart-value{display:none}
.ksui-bar-chart-ends{display:flex;justify-content:space-between;gap:12px}
.ksui-bar-chart-all>summary{cursor:pointer;display:list-item;line-height:32px;font-size:12px;color:${MUTED}}
.ksui-bar-chart-all>summary:focus-visible{outline:2px solid ${BAR}}
.ksui-bar-chart-all li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;font-size:13px;color:${FG}}
.ksui-bar-chart-all li+li{border-top:1px solid ${LINE}}
.ksui-bar-chart-all li>span{min-width:0}
.ksui-bar-chart-all b{flex:none;max-width:45%;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
@media (pointer:coarse){.ksui-bar-chart-all>summary{line-height:44px}}
`;

export default function BarChart(props: BarChartProps) {
  injectCSS(STYLE_ID, STYLE_CSS);
  const values = () => props.points.map((point) => point.value);
  // Bars start at zero, so a negative value hangs below it.
  const low = () => Math.min(0, ...values());
  const range = () => Math.max(0, ...values()) - low() || 1;
  const percent = (value: number) => `${(Math.abs(value) / range()) * 100}%`;
  const dense = () => props.points.length > CAPTIONED;
  const full = (value: number) => (props.format ?? String)(value);
  const short = (value: number) => (props.formatShort ?? full)(value);
  return (
    <div class="ksui-bar-chart">
      <Show
        when={props.points.length}
        fallback={<span class="ksui-bar-chart-empty">{props.emptyText ?? "No data yet."}</span>}
      >
        <ul
          class="ksui-bar-chart-bars"
          classList={{ "ksui-bar-chart-dense": dense() }}
          aria-label={props.label}
        >
          <For each={props.points}>
            {(point) => (
              <li title={`${point.label}: ${full(point.value)}`}>
                <span class="ksui-bar-chart-value" aria-hidden="true">
                  {short(point.value)}
                </span>
                <span class="ksui-bar-chart-sr">{full(point.value)}</span>
                <span class="ksui-bar-chart-track" aria-hidden="true">
                  <i
                    style={{
                      height: percent(point.value),
                      bottom: percent(Math.min(point.value, 0) - low()),
                    }}
                  />
                </span>
                <span class="ksui-bar-chart-label">{point.label}</span>
              </li>
            )}
          </For>
        </ul>
        <Show when={dense()}>
          <div class="ksui-bar-chart-ends" aria-hidden="true">
            <span>{props.points[0].label}</span>
            <span>{props.points.at(-1)!.label}</span>
          </div>
        </Show>
        {/* Tooltips do not exist on touch, so cut labels and values need their own way in. */}
        <details class="ksui-bar-chart-all">
          <summary class="ks-interactive">{props.allValuesLabel ?? "All values"}</summary>
          <ul>
            <For each={props.points}>
              {(point) => (
                <li>
                  <span>{point.label}</span>
                  <b>{full(point.value)}</b>
                </li>
              )}
            </For>
          </ul>
        </details>
      </Show>
    </div>
  );
}
