import { Match, Switch, type JSX } from "solid-js";
import type { LoadErrorScenario } from "../../utils/load-error";

export interface LoadErrorIllustrationProps {
  scenario: LoadErrorScenario;
  class?: string;
}

const SURFACE = "var(--ks-surface-raised, #1a1a1a)";
const SURFACE_SUNKEN = "var(--ks-surface-sunken, #141414)";
const BORDER_STRONG = "var(--ks-border-strong, #3f3f46)";
const FG_MUTED = "var(--ks-fg-muted, #a1a1aa)";
const FG_SUBTLE = "var(--ks-fg-subtle, #71717a)";
const PRIMARY = "var(--ks-primary, #c9a961)";
const WARNING = "var(--ks-warning, #f59e0b)";
const INFO = "var(--ks-info, #38bdf8)";
const DANGER = "var(--ks-danger, #ef4444)";
const SUCCESS = "var(--ks-success, #10b981)";

const WASH_PRIMARY = "color-mix(in srgb, var(--ks-primary, #c9a961) 14%, transparent)";
const WASH_WARNING = "color-mix(in srgb, var(--ks-warning, #f59e0b) 14%, transparent)";
const WASH_INFO = "color-mix(in srgb, var(--ks-info, #38bdf8) 14%, transparent)";
const WASH_DANGER = "color-mix(in srgb, var(--ks-danger, #ef4444) 12%, transparent)";
const WASH_MUTED = "color-mix(in srgb, var(--ks-fg-subtle, #71717a) 16%, transparent)";
const LINE_SOFT = "color-mix(in srgb, var(--ks-border-strong, #3f3f46) 55%, transparent)";
const RING_PRIMARY = "color-mix(in srgb, var(--ks-primary, #c9a961) 35%, transparent)";

/**
 * Clean geometric flat SVG illustration for each LoadErrorScenario.
 * All fills and strokes resolve through `--ks-*` tokens so Dark and Light
 * themes stay crisp with zero border or background box around the art.
 */
export default function LoadErrorIllustration(props: LoadErrorIllustrationProps): JSX.Element {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-illustration-scenario={props.scenario}
      class={props.class ?? "h-28 w-44 shrink-0"}
    >
      <Switch fallback={<GenericArt />}>
        <Match when={props.scenario === "upgrade"}>
          <UpgradeArt />
        </Match>
        <Match when={props.scenario === "network"}>
          <NetworkArt />
        </Match>
        <Match when={props.scenario === "offline"}>
          <OfflineArt />
        </Match>
        <Match when={props.scenario === "server"}>
          <ServerArt />
        </Match>
        <Match when={props.scenario === "forbidden"}>
          <ForbiddenArt />
        </Match>
        <Match when={props.scenario === "not-found"}>
          <NotFoundArt />
        </Match>
        <Match when={props.scenario === "rate-limit"}>
          <RateLimitArt />
        </Match>
      </Switch>
    </svg>
  );
}

function UpgradeArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="46" fill={WASH_PRIMARY} />
      <circle cx="90" cy="60" r="36" stroke={RING_PRIMARY} stroke-width="1.5" stroke-dasharray="6 6" />
      <rect x="48" y="42" width="44" height="44" rx="10" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <rect x="57" y="54" width="26" height="5" rx="2.5" fill={LINE_SOFT} />
      <rect x="57" y="64" width="18" height="5" rx="2.5" fill={LINE_SOFT} />
      <rect x="88" y="34" width="44" height="44" rx="10" fill={SURFACE_SUNKEN} stroke={PRIMARY} stroke-width="2" />
      <path d="M110 47v16m0-16-6 6m6-6 6 6" stroke={PRIMARY} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="110" cy="69" r="2.2" fill={PRIMARY} />
      <circle cx="42" cy="36" r="3" fill={PRIMARY} />
      <circle cx="138" cy="84" r="2.5" fill={WARNING} />
    </>
  );
}

function NetworkArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="44" fill={WASH_INFO} />
      <rect x="28" y="42" width="38" height="36" rx="8" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <rect x="36" y="51" width="22" height="12" rx="3" fill={WASH_MUTED} />
      <circle cx="47" cy="69" r="2.2" fill={FG_MUTED} />
      <rect x="114" y="34" width="38" height="52" rx="8" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <line x1="122" y1="48" x2="144" y2="48" stroke={LINE_SOFT} stroke-width="3" stroke-linecap="round" />
      <line x1="122" y1="59" x2="144" y2="59" stroke={LINE_SOFT} stroke-width="3" stroke-linecap="round" />
      <circle cx="125" cy="72" r="2.5" fill={INFO} />
      <path d="M72 60h12m12 0h12" stroke={PRIMARY} stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 5" />
      <circle cx="90" cy="60" r="6" fill={SURFACE_SUNKEN} stroke={PRIMARY} stroke-width="2" />
      <circle cx="90" cy="60" r="11" stroke={RING_PRIMARY} stroke-width="1.5" stroke-dasharray="3 4" />
    </>
  );
}

function OfflineArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="58" r="44" fill={WASH_MUTED} />
      <path
        d="M54 78h68a17 17 0 0 0 2-33.8A24 24 0 0 0 77 38a20 20 0 0 0-23 40Z"
        fill={SURFACE}
        stroke={BORDER_STRONG}
        stroke-width="2"
        stroke-linejoin="round"
      />
      <line x1="60" y1="86" x2="120" y2="30" stroke={FG_SUBTLE} stroke-width="2.5" stroke-linecap="round" />
      <circle cx="62" cy="96" r="2.5" fill={BORDER_STRONG} />
      <circle cx="90" cy="96" r="2.5" fill={FG_MUTED} />
      <circle cx="118" cy="96" r="2.5" fill={BORDER_STRONG} />
    </>
  );
}

function ServerArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="45" fill={WASH_WARNING} />
      <rect x="52" y="28" width="76" height="22" rx="6" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <circle cx="65" cy="39" r="3" fill={SUCCESS} />
      <rect x="76" y="36.5" width="38" height="5" rx="2.5" fill={LINE_SOFT} />
      <rect x="52" y="56" width="76" height="22" rx="6" fill={SURFACE} stroke={WARNING} stroke-width="2" />
      <circle cx="65" cy="67" r="3" fill={WARNING} />
      <rect x="76" y="64.5" width="30" height="5" rx="2.5" fill={WASH_WARNING} />
      <rect x="52" y="84" width="76" height="16" rx="5" fill={SURFACE_SUNKEN} stroke={BORDER_STRONG} stroke-width="2" />
      <circle cx="65" cy="92" r="2.5" fill={FG_SUBTLE} />
      <path d="M134 40v12" stroke={WARNING} stroke-width="2.5" stroke-linecap="round" />
      <circle cx="134" cy="58" r="2" fill={WARNING} />
    </>
  );
}

function ForbiddenArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="45" fill={WASH_DANGER} />
      <circle cx="90" cy="60" r="35" stroke={LINE_SOFT} stroke-width="1.5" stroke-dasharray="4 6" />
      <path
        d="M90 26 122 39v22c0 20-13.6 34.4-32 40-18.4-5.6-32-20-32-40V39L90 26Z"
        fill={SURFACE}
        stroke={BORDER_STRONG}
        stroke-width="2"
        stroke-linejoin="round"
      />
      <rect x="76" y="56" width="28" height="22" rx="5" fill={SURFACE_SUNKEN} stroke={DANGER} stroke-width="2" />
      <path d="M82 56v-6a8 8 0 0 1 16 0v6" stroke={DANGER} stroke-width="2" stroke-linecap="round" />
      <circle cx="90" cy="66" r="2.8" fill={DANGER} />
    </>
  );
}

function NotFoundArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="44" fill={WASH_PRIMARY} />
      <rect x="46" y="28" width="58" height="68" rx="8" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <rect x="58" y="42" width="34" height="5" rx="2.5" fill={LINE_SOFT} />
      <rect x="58" y="54" width="26" height="5" rx="2.5" fill={LINE_SOFT} />
      <rect x="58" y="66" width="18" height="5" rx="2.5" fill={LINE_SOFT} />
      <circle cx="106" cy="68" r="20" fill={SURFACE_SUNKEN} stroke={PRIMARY} stroke-width="2.5" />
      <path d="m120 82 14 14" stroke={PRIMARY} stroke-width="3" stroke-linecap="round" />
      <path
        d="M101 63a5.2 5.2 0 1 1 7.6 4.6c-1.8 1-2.6 2-2.6 3.7"
        stroke={PRIMARY}
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <circle cx="106" cy="76.5" r="1.6" fill={PRIMARY} />
    </>
  );
}

function RateLimitArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="44" fill={WASH_WARNING} />
      <circle cx="90" cy="60" r="34" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <path d="M90 36v24l15 9" stroke={PRIMARY} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="90" cy="60" r="3.5" fill={PRIMARY} />
      <rect x="34" y="72" width="8" height="14" rx="3" fill={LINE_SOFT} />
      <rect x="46" y="62" width="8" height="24" rx="3" fill={WARNING} />
      <rect x="130" y="66" width="8" height="20" rx="3" fill={LINE_SOFT} />
      <rect x="142" y="76" width="8" height="10" rx="3" fill={WASH_WARNING} />
    </>
  );
}

function GenericArt(): JSX.Element {
  return (
    <>
      <circle cx="90" cy="60" r="44" fill={WASH_MUTED} />
      <rect x="44" y="32" width="92" height="58" rx="10" fill={SURFACE} stroke={BORDER_STRONG} stroke-width="2" />
      <line x1="44" y1="48" x2="136" y2="48" stroke={LINE_SOFT} stroke-width="1.5" />
      <circle cx="56" cy="40" r="2.2" fill={FG_SUBTLE} />
      <circle cx="64" cy="40" r="2.2" fill={FG_SUBTLE} />
      <circle cx="72" cy="40" r="2.2" fill={PRIMARY} />
      <rect x="58" y="60" width="42" height="6" rx="3" fill={LINE_SOFT} />
      <rect x="58" y="72" width="28" height="6" rx="3" fill={WASH_PRIMARY} />
      <circle cx="118" cy="69" r="7" fill={WASH_PRIMARY} stroke={PRIMARY} stroke-width="2" />
    </>
  );
}
