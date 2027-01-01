// FlowGraph — a blueprint/automation-tool renderer for a declarative node graph
// (the projection of a FlowDefinition; see utils/flow-spec). Where FlowRunner
// *executes* a flow, FlowGraph *draws* it as connectable node cards — the way a
// game-engine node editor or n8n shows behavior. With `interactive` it's a
// pan/zoom canvas; with `animated` the connectors flow toward the arrowhead.
//
// Composite: composes the pure graph model (utils/graph) with SVG edges + HTML
// node cards (foreignObject) + interaction. Domain-free; self-contained CSS
// (ksui-fg-* classes + CSS custom props); no Tailwind, no host-brand classes;
// no graph/canvas library — pan/zoom is a group transform, layout is the pure
// layoutGraph. Connectors are drawn BEHIND the opaque cards so an edge never
// visibly crosses a node block.

import type { Component, JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import { For, Show, createEffect, createMemo, createSignal } from "solid-js";
import Database from "../../icons/database";
import MousePointerClick from "../../icons/mouse-pointer-click";
import AppWindow from "../../icons/app-window";
import DownloadCloud from "../../icons/download-cloud";
import ArrowLeftRight from "../../icons/arrow-left-right";
import Calculator from "../../icons/calculator";
import GitBranch from "../../icons/git-branch";
import Save from "../../icons/save";
import Radio from "../../icons/radio";
import Sparkles from "../../icons/sparkles";
import CircleCheck from "../../icons/circle-check-big";
import Circle from "../../icons/circle";
import {
  layoutGraph,
  type GraphDirection,
  type GraphEdge,
  type GraphLayout,
  type GraphMetrics,
  type GraphNode,
  type PositionedNode,
} from "../../utils/graph";
import { injectCSS } from "../../utils/inject-css";

type IconComp = Component<{ size?: number; class?: string }>;

// Blueprint node-kind → icon. Unknown kinds fall back to a plain dot.
const KIND_ICON: Record<string, IconComp> = {
  data: Database,
  trigger: MousePointerClick,
  modal: AppWindow,
  load: DownloadCloud,
  call: ArrowLeftRight,
  compute: Calculator,
  condition: GitBranch,
  commit: Save,
  emit: Radio,
  effect: Sparkles,
  terminal: CircleCheck,
};
const iconFor = (kind?: string): IconComp => KIND_ICON[kind ?? ""] ?? Circle;

// Gaps are at least half the larger node dimension (max(190,60)/2 ≈ 95) on both
// axes, so nodes never crowd a neighbour from any side.
const METRICS: GraphMetrics = { nodeW: 190, nodeH: 60, gapX: 100, gapY: 100, pad: 28 };
const { nodeW, nodeH, pad } = METRICS;
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 3;

const STYLE_ID = "ksui-flow-graph-style";
const STYLE_CSS = `
.ksui-fg-wrap{width:100%;overflow:auto;position:relative;user-select:none;-webkit-user-select:none;}
.ksui-fg-card,.ksui-fg-title,.ksui-fg-kind,.ksui-fg-elabel{user-select:none;-webkit-user-select:none;}
.ksui-fg-wrap.interactive{overflow:hidden;border:1px solid var(--ksui-fg-node-border,color-mix(in srgb, var(--ks-fg, #ffffff) 12%, transparent));border-radius:10px;background:var(--ksui-fg-canvas,var(--ks-bg,#0a0a0a));background-image:radial-gradient(var(--ksui-fg-dot,color-mix(in srgb, var(--ks-fg, #ffffff) 5%, transparent)) 1px,transparent 1px);background-size:20px 20px;cursor:grab;touch-action:none;}
.ksui-fg-wrap.interactive.grabbing{cursor:grabbing;}
.ksui-fg-wrap.scroll{overflow:auto;border:1px solid var(--ksui-fg-node-border,color-mix(in srgb, var(--ks-fg, #ffffff) 12%, transparent));border-radius:10px;background:var(--ksui-fg-canvas,var(--ks-bg,#0a0a0a));background-image:radial-gradient(var(--ksui-fg-dot,color-mix(in srgb, var(--ks-fg, #ffffff) 5%, transparent)) 1px,transparent 1px);background-size:20px 20px;}
.ksui-fg-svg{display:block;max-width:100%;height:auto;font-family:inherit;}
.ksui-fg-wrap.scroll .ksui-fg-svg{margin:0 auto;}
.ksui-fg-wrap.interactive .ksui-fg-svg{max-width:none;width:100%;height:100%;}
.ksui-fg-edge{fill:none;stroke:var(--ksui-fg-edge,color-mix(in srgb, var(--ks-fg, #ffffff) 28%, transparent));stroke-width:1.75;}
.ksui-fg-edge.dashed{stroke-dasharray:5 4;}
.ksui-fg-edge.primary{stroke:var(--ksui-fg-primary,var(--ks-primary,#c9a961));}
.ksui-fg-edge.info{stroke:var(--ks-info,#38bdf8);}
.ksui-fg-edge.success{stroke:var(--ks-success,#10b981);}
.ksui-fg-edge.danger{stroke:var(--ks-danger,#ef4444);}
.ksui-fg-edge.muted{stroke:color-mix(in srgb, var(--ks-fg, #ffffff) 20%, transparent);}
.ksui-fg-edge.flow{stroke-dasharray:6 5;animation:ksui-fg-march .8s linear infinite;}
@keyframes ksui-fg-march{to{stroke-dashoffset:-11;}}
@media (prefers-reduced-motion:reduce){.ksui-fg-edge.flow{animation:none;}}
.ksui-fg-handle{fill:var(--ksui-fg-canvas,var(--ks-bg,#0a0a0a));stroke:var(--ksui-fg-edge,color-mix(in srgb, var(--ks-fg, #ffffff) 40%, transparent));stroke-width:1.5;}
.ksui-fg-node,.ksui-fg-edge,.ksui-fg-elabel,.ksui-fg-elabel-bg,.ksui-fg-handle{transition:opacity .12s ease;}
.ksui-fg-dim{opacity:0.14;}
.ksui-fg-elabel{fill:var(--ksui-fg-muted,color-mix(in srgb, var(--ks-fg, #ffffff) 78%, transparent));font-size:9.5px;}
.ksui-fg-elabel-bg{fill:var(--ksui-fg-canvas,var(--ks-bg,#0a0a0a));opacity:0.92;}
.ksui-fg-card{box-sizing:border-box;height:100%;display:flex;align-items:center;gap:9px;padding:0 11px;border-radius:9px;background:var(--ksui-fg-card,var(--ks-overlay-surface,#18181b));border:1px solid var(--ksui-fg-node-border,color-mix(in srgb, var(--ks-fg, #ffffff) 14%, transparent));border-left-width:3px;overflow:hidden;}
.ksui-fg-node.clickable .ksui-fg-card{cursor:pointer;}
.ksui-fg-node.clickable .ksui-fg-card:hover{background:var(--ks-surface-raised,#1a1a1a);}
.ksui-fg-node:focus{outline:none;}
.ksui-fg-node:focus-visible .ksui-fg-card{border-color:var(--ksui-fg-primary,var(--ks-primary,#c9a961));}
.ksui-fg-chip{flex:none;width:30px;height:30px;border-radius:7px;display:flex;align-items:center;justify-content:center;color:var(--ks-fg,#ffffff);}
.ksui-fg-txt{min-width:0;display:flex;flex-direction:column;line-height:1.15;}
.ksui-fg-title{font-size:12px;font-weight:600;color:var(--ksui-fg-fg,var(--ks-fg,#ffffff));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ksui-fg-kind{font-size:9px;text-transform:uppercase;letter-spacing:0.06em;color:var(--ksui-fg-muted,color-mix(in srgb, var(--ks-fg, #ffffff) 45%, transparent));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ksui-fg-card.primary{border-left-color:var(--ks-primary,#c9a961);} .ksui-fg-card.primary .ksui-fg-chip{background:var(--ks-primary,#c9a961);color:var(--ks-fg-on-primary,#0a0a0a);}
.ksui-fg-card.info{border-left-color:var(--ks-info,#38bdf8);} .ksui-fg-card.info .ksui-fg-chip{background:var(--ks-info-bg,rgba(56,189,248,0.12));}
.ksui-fg-card.success{border-left-color:var(--ks-success,#10b981);} .ksui-fg-card.success .ksui-fg-chip{background:var(--ks-success-bg,rgba(16,185,129,0.12));}
.ksui-fg-card.danger{border-left-color:var(--ks-danger,#ef4444);} .ksui-fg-card.danger .ksui-fg-chip{background:var(--ks-danger-bg,rgba(239,68,68,0.12));}
.ksui-fg-card.muted{border-left-color:color-mix(in srgb, var(--ks-fg, #ffffff) 30%, transparent);} .ksui-fg-card.muted .ksui-fg-chip{background:var(--ks-border-strong,#3f3f46);}
.ksui-fg-empty{padding:1.75rem 1rem;text-align:center;font-size:0.82rem;color:var(--ksui-fg-muted,color-mix(in srgb, var(--ks-fg, #ffffff) 55%, transparent));}
.ksui-fg-controls{position:absolute;right:8px;bottom:8px;display:flex;gap:4px;z-index:1;}
.ksui-fg-ctrl{width:24px;height:24px;display:grid;place-items:center;border-radius:5px;border:1px solid var(--ksui-fg-node-border,color-mix(in srgb, var(--ks-fg, #ffffff) 18%, transparent));background:var(--ksui-fg-card,var(--ks-surface-raised,#1a1a1a));color:var(--ksui-fg-fg,var(--ks-fg,#ffffff));font-size:14px;line-height:1;cursor:pointer;user-select:none;}
.ksui-fg-ctrl:hover{background:var(--ks-surface-raised,#1a1a1a);}
.ksui-fg-hint{position:absolute;left:8px;bottom:8px;font-size:9.5px;color:var(--ksui-fg-muted,color-mix(in srgb, var(--ks-fg, #ffffff) 40%, transparent));pointer-events:none;}
`;

export interface FlowGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** "layered" (default) flows roots→leaves; "bipartite" splits source/sink. */
  layout?: GraphLayout;
  /** Shown when there are no nodes to draw. */
  emptyLabel?: string;
  /** Accessible description of the whole graph (the svg's aria-label). */
  ariaLabel?: string;
  /** When supplied, node cards become buttons that fire this with the node id. */
  onNodeSelect?: (id: string) => void;
  /** Turn the graph into a pan (drag) + zoom (wheel/buttons) canvas. Ignored for
   *  vertical direction, which scrolls instead. */
  interactive?: boolean;
  /** Animate connectors as marching dashes flowing toward the arrowhead. */
  animated?: boolean;
  /** "horizontal" (default) flows left→right; "vertical" flows top→bottom and
   *  renders in a scrollable panel (scroll to follow the flow). */
  direction?: GraphDirection;
  /** Viewport height in px — canvas height (horizontal) or max scroll height
   *  (vertical). Default 360. */
  height?: number;
  testId?: string;
}

/** Trim a label to fit the card (CSS ellipsis also guards, but keep SVG sane). */
function clip(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

export const FlowGraph: Component<FlowGraphProps> = (props) => {
  injectCSS(STYLE_ID, STYLE_CSS);
  const tid = (s: string) => (props.testId ? `${props.testId}-${s}` : undefined);

  const vertical = () => props.direction === "vertical";
  // Pan/zoom canvas applies whenever interactive — in BOTH directions. Direction
  // only changes the layout axis + how connectors leave/enter the cards.
  const canvas = () => !!props.interactive;
  const laid = createMemo(() =>
    layoutGraph(props.nodes, props.edges, props.layout ?? "layered", METRICS, props.direction),
  );

  // Node ports: a node shows an INPUT handle only when something feeds it (so a
  // trigger/root has none), and one OUTPUT handle per outgoing edge — a 2-branch
  // condition therefore has two output handles, each driving a distinct edge.
  const ports = createMemo(() => {
    const incoming = new Set<string>();
    const outBySource = new Map<string, GraphEdge[]>();
    for (const e of props.edges) {
      incoming.add(e.to);
      const arr = outBySource.get(e.from) ?? [];
      arr.push(e);
      outBySource.set(e.from, arr);
    }
    return { incoming, outBySource };
  });

  // Order each node's outgoing edges by their TARGET's cross-axis position, so
  // output handle 0 (leftmost/topmost) drives the edge whose target sits
  // leftmost — branches then fan out without crossing (a condition's yes/no
  // reach the correct sides). Falls back to declared order when positions tie.
  const outRank = createMemo(() => {
    const rank = new Map<GraphEdge, number>();
    const bySource = ports().outBySource;
    const isVert = vertical();
    const layoutById = laid().byId;
    for (const es of bySource.values()) {
      const ranked = [...es].map((e, i) => ({
        e,
        i,
        pos: (() => {
          const p = layoutById.get(e.to);
          return p ? (isVert ? p.x : p.y) : 0;
        })(),
      }));
      ranked.sort((a, b) => a.pos - b.pos || a.i - b.i);
      ranked.forEach(({ e }, idx) => rank.set(e, idx));
    }
    return rank;
  });

  // The position of a node's i-th output handle (of n), spread along the leaving
  // edge (bottom for vertical, right for horizontal). A single output centers.
  const outHandle = (src: PositionedNode, i: number, n: number): { x: number; y: number } => {
    const f = (i + 1) / (n + 1);
    return vertical()
      ? { x: src.x + nodeW * f, y: src.y + nodeH }
      : { x: src.x + nodeW, y: src.y + nodeH * f };
  };
  const inHandle = (dst: PositionedNode): { x: number; y: number } =>
    vertical()
      ? { x: dst.x + nodeW / 2, y: dst.y }
      : { x: dst.x, y: dst.y + nodeH / 2 };

  // ── Node drag (move a node; edges follow) ──────────────────────────────────
  const [offsets, setOffsets] = createSignal<Record<string, { dx: number; dy: number }>>({});
  // The drawn position of a node = its laid-out slot + any drag offset.
  const pos = (n: PositionedNode): PositionedNode => {
    const o = offsets()[n.id];
    return o ? { ...n, x: n.x + o.dx, y: n.y + o.dy } : n;
  };
  const drawn = (id: string): PositionedNode | undefined => {
    const n = laid().byId.get(id);
    return n ? pos(n) : undefined;
  };

  // ── Highlight (hover/click dims everything not connected) ──────────────────
  const [hover, setHover] = createSignal<string | null>(null);
  const [pinned, setPinned] = createSignal<string | null>(null);
  const active = () => pinned() ?? hover();
  const lit = createMemo<Set<string> | null>(() => {
    const a = active();
    if (!a) return null;
    const s = new Set<string>([a]);
    for (const e of props.edges) {
      if (e.from === a) s.add(e.to);
      if (e.to === a) s.add(e.from);
    }
    return s;
  });
  const nodeDim = (id: string) => lit() !== null && !lit()!.has(id);
  const edgeDim = (e: GraphEdge) =>
    lit() !== null && !(lit()!.has(e.from) && lit()!.has(e.to) && (e.from === active() || e.to === active()));

  const [view, setView] = createSignal({ x: 0, y: 0, k: 1 });
  const [grabbing, setGrabbing] = createSignal(false);
  let svgRef: SVGSVGElement | undefined;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let moved = false;

  // Fit the whole graph into the viewport (zoom-to-fit), centered, from the
  // ACTUAL drawn bounding box (including any drag offsets) so the reset control
  // always frames everything regardless of pan/zoom/drag state.
  const fitView = () => {
    if (!svgRef) return;
    const rect = svgRef.getBoundingClientRect();
    const vw = rect.width;
    const vh = rect.height;
    const ns = laid().nodes.map(pos);
    if (!vw || !vh || ns.length === 0) return;
    const minX = Math.min(...ns.map((n) => n.x)) - pad;
    const minY = Math.min(...ns.map((n) => n.y)) - pad;
    const maxX = Math.max(...ns.map((n) => n.x)) + nodeW + pad;
    const maxY = Math.max(...ns.map((n) => n.y)) + nodeH + pad;
    const gw = Math.max(1, maxX - minX);
    const gh = Math.max(1, maxY - minY);
    const k = Math.min(vw / gw, vh / gh, 1.4);
    setView({ x: (vw - gw * k) / 2 - minX * k, y: (vh - gh * k) / 2 - minY * k, k });
  };
  // Default placement: NOT zoom-to-fit (keep 1:1), just pan so the graph's top is
  // centered horizontally and visible — otherwise a centered layout can sit
  // off-screen. Re-runs whenever the node SET changes (e.g. the flow selector
  // switches flows), clearing prior drags, so a freshly-chosen flow is framed
  // instead of leaving the view on the previous flow's now-empty region.
  const nodeSig = createMemo(() => props.nodes.map((n) => n.id).join("|"));
  let lastSig: string | null = null;
  createEffect(() => {
    const sig = nodeSig();
    if (canvas() && sig !== lastSig && laid().nodes.length > 0 && svgRef) {
      lastSig = sig;
      setOffsets({});
      requestAnimationFrame(() => {
        if (!svgRef) return;
        const vw = svgRef.clientWidth || 0;
        const ns = laid().nodes;
        if (!vw || ns.length === 0) return;
        const minX = Math.min(...ns.map((n) => n.x));
        const maxX = Math.max(...ns.map((n) => n.x)) + nodeW;
        const minY = Math.min(...ns.map((n) => n.y));
        // Center horizontally, align the content's actual top to a small margin.
        setView({ x: vw / 2 - (minX + maxX) / 2, y: pad - minY, k: 1 });
      });
    }
  });

  const clampK = (k: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k));
  const zoomBy = (factor: number, cx?: number, cy?: number) => {
    const v = view();
    const k = clampK(v.k * factor);
    const px = cx ?? (svgRef?.clientWidth ?? 0) / 2;
    const py = cy ?? (svgRef?.clientHeight ?? 0) / 2;
    setView({ x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k), k });
  };
  const onWheel = (e: WheelEvent) => {
    if (!canvas()) return;
    e.preventDefault();
    const rect = svgRef?.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - (rect?.left ?? 0), e.clientY - (rect?.top ?? 0));
  };
  // A press that started on a node card (recorded by the card's handler) becomes
  // a node-drag; a press on empty canvas pans. svgRef captures the pointer so the
  // gesture continues even when it leaves the element.
  let pendingNode: string | null = null;
  let nodeDrag: string | null = null;
  const onPointerDown = (e: PointerEvent) => {
    if (!canvas()) return;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    svgRef?.setPointerCapture(e.pointerId);
    if (pendingNode) {
      nodeDrag = pendingNode;
      pendingNode = null;
    } else {
      dragging = true;
      setGrabbing(true);
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging && !nodeDrag) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    lastX = e.clientX;
    lastY = e.clientY;
    if (nodeDrag) {
      const id = nodeDrag;
      const k = view().k || 1;
      setOffsets((o) => {
        const cur = o[id] ?? { dx: 0, dy: 0 };
        return { ...o, [id]: { dx: cur.dx + dx / k, dy: cur.dy + dy / k } };
      });
    } else {
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  };
  const endDrag = (e: PointerEvent) => {
    // A press on a node that didn't move = a click → toggle its pinned highlight.
    // A press on empty canvas that didn't move = a click-away → clear the focus.
    if (nodeDrag && !moved) setPinned((p) => (p === nodeDrag ? null : nodeDrag));
    else if (dragging && !moved) setPinned(null);
    dragging = false;
    nodeDrag = null;
    pendingNode = null;
    setGrabbing(false);
    try {
      svgRef?.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
  };

  // Bezier from a source output handle to a target input handle. Control points
  // pulled along the flow axis (down for vertical, right for horizontal) so the
  // curve bows through the gaps rather than cutting across rows.
  // Control-point reach is capped so a long edge (e.g. a back-edge looping up)
  // curves gently instead of ballooning its handles far past the endpoints.
  const edgePath = (a: { x: number; y: number }, b: { x: number; y: number }): string => {
    if (vertical()) {
      const dy = Math.min(110, Math.max(34, Math.abs(b.y - a.y) * 0.5));
      return `M ${a.x} ${a.y} C ${a.x} ${a.y + dy}, ${b.x} ${b.y - dy}, ${b.x} ${b.y}`;
    }
    const dx = Math.min(140, Math.max(46, Math.abs(b.x - a.x) * 0.5));
    return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
  };
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  const selectNode = (id: string) => {
    if (moved) return;
    props.onNodeSelect?.(id);
  };
  const activate = (e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      props.onNodeSelect?.(id);
    }
  };
  const groupTransform = () =>
    canvas() ? `translate(${view().x} ${view().y}) scale(${view().k})` : undefined;

  return (
    <div
      class="ksui-fg-wrap"
      classList={{ interactive: canvas(), scroll: vertical(), grabbing: grabbing() }}
      style={
        canvas()
          ? { height: `${props.height ?? 360}px` }
          : vertical()
            ? { "max-height": `${props.height ?? 360}px` }
            : undefined
      }
      data-testid={tid("root")}
    >
      <Show
        when={laid().nodes.length > 0}
        fallback={
          <p class="ksui-fg-empty" data-testid={tid("empty")}>
            {props.emptyLabel ?? "Nothing to show yet."}
          </p>
        }
      >
        <svg
          ref={svgRef}
          class="ksui-fg-svg"
          viewBox={canvas() ? undefined : `0 0 ${laid().width} ${laid().height}`}
          width={canvas() ? "100%" : laid().width}
          height={canvas() ? "100%" : laid().height}
          role="img"
          aria-label={props.ariaLabel ?? "Flow graph"}
          data-testid={tid("svg")}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <defs>
            <marker
              id="ksui-fg-arrow"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path
                d="M0 0 L8 4 L0 8 z"
                fill="var(--ksui-fg-edge,color-mix(in srgb, var(--ks-fg, #ffffff) 45%, transparent))"
              />
            </marker>
          </defs>

          <g transform={groupTransform()}>
            {/* 1) Connectors — drawn first so the opaque cards paint over them. */}
            <For each={props.edges}>
              {(e) => {
                const s = () => drawn(e.from);
                const t = () => drawn(e.to);
                return (
                  <Show when={s() && t()}>
                    {(() => {
                      // Reactive endpoints so the connector follows a dragged node;
                      // the output-handle slot is ranked by target position to avoid
                      // crossings.
                      const sibs = ports().outBySource.get(e.from) ?? [];
                      const a = () =>
                        outHandle(s() as PositionedNode, outRank().get(e) ?? 0, sibs.length || 1);
                      const b = () => inHandle(t() as PositionedNode);
                      const m = () => mid(a(), b());
                      const lbl = () => clip(e.label ?? "", 18);
                      return (
                        <g classList={{ "ksui-fg-dim": edgeDim(e) }}>
                          <path
                            class={`ksui-fg-edge ${e.accent ?? ""} ${e.dashed ? "dashed" : ""} ${
                              props.animated ? "flow" : ""
                            }`}
                            d={edgePath(a(), b())}
                            marker-end="url(#ksui-fg-arrow)"
                          />
                          <Show when={e.label}>
                            <rect
                              class="ksui-fg-elabel-bg"
                              x={m().x - lbl().length * 2.7 - 3}
                              y={m().y - 7}
                              width={lbl().length * 5.4 + 6}
                              height={12}
                              rx={3}
                            />
                            <text class="ksui-fg-elabel" x={m().x} y={m().y + 2} text-anchor="middle">
                              {lbl()}
                            </text>
                          </Show>
                        </g>
                      );
                    })()}
                  </Show>
                );
              }}
            </For>

            {/* 2) Node cards (opaque HTML via foreignObject — the blueprint look). */}
            <For each={laid().nodes}>
              {(base) => {
                const n = () => pos(base);
                const clickable = () => typeof props.onNodeSelect === "function";
                return (
                  <foreignObject
                    x={n().x}
                    y={n().y}
                    width={nodeW}
                    height={nodeH}
                    class="ksui-fg-node"
                    classList={{ clickable: clickable(), "ksui-fg-dim": nodeDim(base.id) }}
                    data-testid={tid(`node-${base.id}`)}
                    role={clickable() ? "button" : undefined}
                    tabindex={clickable() ? 0 : undefined}
                    aria-label={base.sublabel ? `${base.label} — ${base.sublabel}` : base.label}
                    onClick={() => {
                      if (clickable()) selectNode(base.id);
                    }}
                    onKeyDown={(ev) => {
                      if (clickable()) activate(ev, base.id);
                    }}
                    onPointerDown={() => {
                      if (canvas()) pendingNode = base.id;
                    }}
                    onPointerEnter={() => {
                      if (canvas()) setHover(base.id);
                    }}
                    onPointerLeave={() => {
                      if (canvas()) setHover(null);
                    }}
                  >
                    <div
                      // @ts-expect-error xmlns switches the foreignObject child back to HTML ns
                      xmlns="http://www.w3.org/1999/xhtml"
                      class={`ksui-fg-card ${base.accent ?? "muted"}`}
                      style={canvas() ? { cursor: "grab" } : { "pointer-events": "none" }}
                    >
                      <span class="ksui-fg-chip">
                        <Dynamic component={iconFor(base.kind)} size={15} />
                      </span>
                      <span class="ksui-fg-txt">
                        <span class="ksui-fg-title">{base.label}</span>
                        <Show when={base.sublabel}>
                          <span class="ksui-fg-kind">{base.sublabel}</span>
                        </Show>
                      </span>
                    </div>
                  </foreignObject>
                );
              }}
            </For>

            {/* 3) I/O port handles, over everything. INPUT only when fed (a
                 trigger/root has none); one OUTPUT per outgoing edge (a 2-branch
                 condition shows two). */}
            <For each={laid().nodes}>
              {(base) => {
                const n = () => pos(base);
                const outs = () => ports().outBySource.get(base.id) ?? [];
                const hasIn = () => ports().incoming.has(base.id);
                return (
                  <g classList={{ "ksui-fg-dim": nodeDim(base.id) }}>
                    {/* cx/cy are accessor-driven so handles follow a dragged node. */}
                    <Show when={hasIn()}>
                      <circle
                        class="ksui-fg-handle in"
                        cx={inHandle(n()).x}
                        cy={inHandle(n()).y}
                        r={3.5}
                      />
                    </Show>
                    <For each={outs()}>
                      {(_e, i) => (
                        <circle
                          class="ksui-fg-handle out"
                          cx={outHandle(n(), i(), outs().length).x}
                          cy={outHandle(n(), i(), outs().length).y}
                          r={3.5}
                        />
                      )}
                    </For>
                  </g>
                );
              }}
            </For>
          </g>
        </svg>

        <Show when={canvas()}>
          <div class="ksui-fg-controls" data-testid={tid("controls")}>
            <button type="button" class="ksui-fg-ctrl" aria-label="Zoom in" onClick={() => zoomBy(1.2)}>
              +
            </button>
            <button
              type="button"
              class="ksui-fg-ctrl"
              aria-label="Zoom out"
              onClick={() => zoomBy(1 / 1.2)}
            >
              −
            </button>
            <button
              type="button"
              class="ksui-fg-ctrl"
              aria-label="Fit to view"
              data-testid={tid("reset")}
              onClick={fitView}
            >
              ⤢
            </button>
          </div>
          <span class="ksui-fg-hint">drag to pan · scroll to zoom</span>
        </Show>
      </Show>
    </div>
  ) as JSX.Element;
};

export default FlowGraph;
