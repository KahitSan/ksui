import { createEffect, createSignal, For, on, untrack, type JSX } from "solid-js";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-keepalive-tabs-style";

const CSS = `
.ksui-keepalive-tabs{width:100%;min-width:0;}
.ksui-keepalive-panel{width:100%;min-width:0;}
.ksui-keepalive-panel[hidden]{display:none;}
`;

export interface KeepAliveTabPanel {
  /** Stable identifier for the tab panel. */
  key: string;
  /** Optional DOM id for wiring `aria-controls` from the matching tab button. */
  id?: string;
  /** Optional `aria-labelledby` referencing the matching tab button id. */
  ariaLabelledBy?: string;
  /** Lazily mounts the panel on first activation; kept mounted while hidden afterward. */
  render: () => JSX.Element;
}

export interface KeepAliveTabsProps {
  /** Panel definitions. Each panel renders only after its key becomes active. */
  tabs: KeepAliveTabPanel[];
  /** Currently active tab key. */
  activeKey: string;
  /** Optional scope identifier; changing it unmounts cached panels and remounts the active tab. */
  scopeKey?: string | number | null;
  class?: string;
  panelClass?: string;
  testId?: string;
}

interface MountedPanel {
  id: string;
  key: string;
}

/**
 * Preserves visited tab panels in the DOM using `hidden` so switching tabs
 * destroys zero nodes, while lazily deferring unvisited tabs and resetting
 * cleanly when `scopeKey` changes.
 */
export default function KeepAliveTabs(props: KeepAliveTabsProps): JSX.Element {
  injectCSS(STYLE_ID, CSS);

  let generation = 0;
  const initialKey = untrack(() => props.activeKey);
  const initialExists = untrack(() => props.tabs.some((t) => t.key === initialKey));
  const [mounted, setMounted] = createSignal<MountedPanel[]>(
    initialExists ? [{ id: `${generation}:${initialKey}`, key: initialKey }] : [],
  );

  createEffect(
    on(
      () => props.scopeKey,
      () => {
        generation += 1;
        const active = untrack(() => props.activeKey);
        const exists = untrack(() => props.tabs.some((t) => t.key === active));
        setMounted(exists ? [{ id: `${generation}:${active}`, key: active }] : []);
      },
      { defer: true },
    ),
  );

  createEffect(() => {
    const key = props.activeKey;
    const exists = props.tabs.some((t) => t.key === key);
    if (!exists) return;
    setMounted((prev) => {
      if (prev.some((item) => item.key === key)) return prev;
      return [...prev, { id: `${generation}:${key}`, key }];
    });
  });

  return (
    <div
      class={props.class ? `ksui-keepalive-tabs ${props.class}` : "ksui-keepalive-tabs"}
      data-testid={props.testId ?? "keepalive-tabs"}
    >
      <For each={mounted()}>
        {(item) => {
          const entry = untrack(() => props.tabs.find((t) => t.key === item.key));
          if (!entry) return null;
          const isActive = () => props.activeKey === item.key;
          // Evaluate once outside JSX so reactive tracking cannot re-invoke render().
          const content = untrack(() => entry.render());
          return (
            <div
              id={entry.id}
              role="tabpanel"
              aria-labelledby={entry.ariaLabelledBy}
              data-tab-panel={item.key}
              data-state={isActive() ? "active" : "inactive"}
              hidden={!isActive()}
              class={
                props.panelClass
                  ? `ksui-keepalive-panel ${props.panelClass}`
                  : "ksui-keepalive-panel"
              }
            >
              {content}
            </div>
          );
        }}
      </For>
    </div>
  );
}
