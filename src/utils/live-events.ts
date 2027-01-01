// Shared Server-Sent Events (SSE) client for live resource updates.
// Opens at most one EventSource per URL per browser tab using reference counting.

import { createEffect, createSignal, onCleanup, type Accessor } from "solid-js";

export const DEFAULT_LIVE_EVENTS_URL = "/api/events";
export const DEFAULT_LIVE_DEBOUNCE_MS = 500;

export interface LiveEvent {
  resource: string;
  action?: string;
  workspaceId?: string | number | null;
}

type Subscriber = {
  onEvent?: (event: LiveEvent) => void;
  onReconnect?: () => void;
  onConnectionChange?: (connected: boolean) => void;
};

interface SharedConnection {
  url: string;
  source: EventSource;
  subscribers: Set<Subscriber>;
  connected: boolean;
  hasConnectedOnce: boolean;
  sawDrop: boolean;
  dispose: () => void;
}

const connections = new Map<string, SharedConnection>();

function parseLiveEvent(raw: string): LiveEvent | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;
    const rec = parsed as Record<string, unknown>;
    if (typeof rec.resource !== "string" || rec.resource.length === 0) return null;
    const event: LiveEvent = { resource: rec.resource };
    if (typeof rec.action === "string") event.action = rec.action;
    if (
      typeof rec.workspaceId === "string" ||
      typeof rec.workspaceId === "number" ||
      rec.workspaceId === null
    ) {
      event.workspaceId = rec.workspaceId;
    }
    return event;
  } catch {
    return null;
  }
}

function getOrCreateConnection(url: string): SharedConnection {
  const existing = connections.get(url);
  if (existing) return existing;

  const source = new EventSource(url);
  const subscribers = new Set<Subscriber>();

  const setConnected = (next: boolean) => {
    conn.connected = next;
    for (const sub of subscribers) {
      sub.onConnectionChange?.(next);
    }
  };

  const handleHello = () => {
    const isReconnect = conn.hasConnectedOnce || conn.sawDrop;
    conn.hasConnectedOnce = true;
    conn.sawDrop = false;
    setConnected(true);
    if (isReconnect) {
      for (const sub of subscribers) {
        sub.onReconnect?.();
      }
    }
  };

  const handleOpen = () => {
    setConnected(true);
  };

  const handleError = () => {
    if (conn.hasConnectedOnce) conn.sawDrop = true;
    setConnected(false);
  };

  const handleMessage = (msg: MessageEvent) => {
    const event = parseLiveEvent(typeof msg.data === "string" ? msg.data : "");
    if (!event) return;
    for (const sub of subscribers) {
      sub.onEvent?.(event);
    }
  };

  source.addEventListener("hello", handleHello);
  source.addEventListener("change", handleMessage as EventListener);
  source.addEventListener("message", handleMessage as EventListener);
  source.addEventListener("open", handleOpen);
  source.addEventListener("error", handleError);

  const conn: SharedConnection = {
    url,
    source,
    subscribers,
    connected: false,
    hasConnectedOnce: false,
    sawDrop: false,
    dispose: () => {
      source.removeEventListener("hello", handleHello);
      source.removeEventListener("change", handleMessage as EventListener);
      source.removeEventListener("message", handleMessage as EventListener);
      source.removeEventListener("open", handleOpen);
      source.removeEventListener("error", handleError);
      source.close();
      connections.delete(url);
    },
  };

  connections.set(url, conn);
  return conn;
}

function readMaybeAccessor<T>(value: Accessor<T> | T): T {
  return typeof value === "function" ? (value as Accessor<T>)() : value;
}

export interface UseLiveEventsOptions {
  /** Reactive SSE endpoint URL accessor (plain string deprecated). Defaults to "/api/events". */
  url?: Accessor<string> | string;
  /** Optional active tenant filter; ignores events carrying a different workspaceId. */
  workspaceId?: Accessor<string | number | null | undefined> | string | number | null;
  /** Toggle subscription reactively. Defaults to true. */
  enabled?: Accessor<boolean> | boolean;
  /** Fired for each matching JSON event `{ resource, action, workspaceId }`. */
  onEvent?: (event: LiveEvent) => void;
  /** Fired on `hello` after a prior connection drop (catch-up reload). */
  onReconnect?: () => void;
  /** Fired when the browser fires `online`. */
  onOnline?: () => void;
}

export interface LiveEventsHandle {
  connected: Accessor<boolean>;
}

/**
 * Subscribe to the shared tab-level EventSource for live invalidation events.
 * Automatically tracks reference counts, switches streams when a reactive URL
 * changes, and closes the stream when unused.
 */
export function useLiveEvents(options: UseLiveEventsOptions = {}): LiveEventsHandle {
  const [connected, setConnected] = createSignal(false);

  createEffect(() => {
    const enabled = options.enabled === undefined ? true : readMaybeAccessor(options.enabled);
    if (!enabled || typeof EventSource === "undefined") {
      setConnected(false);
      return;
    }

    const url =
      options.url === undefined ? DEFAULT_LIVE_EVENTS_URL : readMaybeAccessor(options.url);
    const conn = getOrCreateConnection(url);
    const sub: Subscriber = {
      onEvent: (event) => {
        const expected =
          options.workspaceId === undefined ? undefined : readMaybeAccessor(options.workspaceId);
        if (
          expected !== undefined &&
          expected !== null &&
          event.workspaceId !== undefined &&
          event.workspaceId !== null &&
          String(event.workspaceId) !== String(expected)
        ) {
          return;
        }
        options.onEvent?.(event);
      },
      onReconnect: () => options.onReconnect?.(),
      onConnectionChange: (next) => setConnected(next),
    };

    conn.subscribers.add(sub);
    setConnected(conn.connected);

    const handleOnline = () => {
      options.onOnline?.();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
    }

    onCleanup(() => {
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
      }
      conn.subscribers.delete(sub);
      if (conn.subscribers.size === 0) {
        conn.dispose();
      }
    });
  });

  return { connected };
}

export type LiveReloadReason = "event" | "reconnect" | "online";

export interface UseLiveResourceOptions {
  /** One or more resource names to watch for invalidation events. */
  resource: string | readonly string[];
  /** Called once per debounced burst, reconnect hello, or browser online event. */
  onReload: (reason: LiveReloadReason, event?: LiveEvent) => void;
  /** Reactive SSE endpoint URL accessor (plain string deprecated). Defaults to "/api/events". */
  url?: Accessor<string> | string;
  /** Optional active tenant filter; ignores events carrying a different workspaceId. */
  workspaceId?: Accessor<string | number | null | undefined> | string | number | null;
  /** Toggle subscription reactively. Defaults to true. */
  enabled?: Accessor<boolean> | boolean;
  /** Burst debounce window in milliseconds. Defaults to 500ms. */
  debounceMs?: number;
}

/**
 * Watch one or more resources on the shared EventSource, debouncing event bursts
 * and triggering a full reload on reconnect `hello` or browser `online`.
 */
export function useLiveResource(options: UseLiveResourceOptions): LiveEventsHandle {
  const watched = new Set(
    typeof options.resource === "string" ? [options.resource] : options.resource,
  );
  const debounceMs = options.debounceMs ?? DEFAULT_LIVE_DEBOUNCE_MS;

  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastEvent: LiveEvent | undefined;

  const clearTimer = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  onCleanup(clearTimer);

  return useLiveEvents({
    url: options.url,
    workspaceId: options.workspaceId,
    enabled: options.enabled,
    onEvent: (event) => {
      if (!watched.has(event.resource) && !watched.has("*")) return;
      lastEvent = event;
      clearTimer();
      timer = setTimeout(() => {
        timer = undefined;
        const latest = lastEvent;
        lastEvent = undefined;
        options.onReload("event", latest);
      }, debounceMs);
    },
    onReconnect: () => {
      clearTimer();
      lastEvent = undefined;
      options.onReload("reconnect");
    },
    onOnline: () => {
      clearTimer();
      lastEvent = undefined;
      options.onReload("online");
    },
  });
}

/** Reset active shared connections (intended for tests). */
export function _resetLiveEventsForTest(): void {
  for (const conn of [...connections.values()]) {
    conn.dispose();
  }
}
