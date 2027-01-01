import { createRoot, type Resource } from "solid-js";
import { createSafeQuery } from "./safe-query";
import { getActiveWorkspaceId } from "./integration";
import type { AvatarAccount } from "../components/base/AccountAvatar";

export interface IndexShape {
  byId: Map<number | string, AvatarAccount>;
  nameById: Map<number | string, string>;
}

interface RawAccountRow extends AvatarAccount {
  hasLogo?: boolean;
}

function resolveHasLogo(a: RawAccountRow): boolean {
  if (typeof a.hasLogo === "boolean") return a.hasLogo;
  return typeof a.s3_link === "string" && a.s3_link.trim() !== "";
}

async function fetchStatusBucket(
  status: "active" | "archived",
): Promise<{ rows: RawAccountRow[]; ok: boolean }> {
  try {
    const r = await fetch(`/api/financial-accounts?status=${status}&limit=200`, {
      credentials: "include",
    });
    if (!r.ok) return { rows: [], ok: false };
    const body = await r.json();
    return { rows: Array.isArray(body?.data) ? (body.data as RawAccountRow[]) : [], ok: true };
  } catch {
    return { rows: [], ok: false };
  }
}

let lastWsId: number | string | null = null;
let lastAttemptFailed = false;
let fetchSeq = 0;
let sharedResource: Resource<IndexShape> | undefined;
let sharedRefetch: (() => unknown) | undefined;
let disposeSharedRoot: (() => void) | undefined;

async function fetchAccountsIndex(wsId: number | string | null): Promise<IndexShape> {
  const byId = new Map<number | string, AvatarAccount>();
  const nameById = new Map<number | string, string>();
  const seq = ++fetchSeq;
  lastWsId = wsId;
  if (wsId == null) {
    lastAttemptFailed = false;
    return { byId, nameById };
  }

  const [activeResult, archivedResult] = await Promise.all([
    fetchStatusBucket("active"),
    fetchStatusBucket("archived"),
  ]);
  if (seq === fetchSeq) {
    lastAttemptFailed = !activeResult.ok || !archivedResult.ok;
  }

  for (const a of activeResult.rows) {
    byId.set(a.id, {
      id: a.id,
      type: a.type,
      name: a.name,
      icon: a.icon ?? null,
      color: a.color ?? null,
      s3_link: a.s3_link ?? null,
      hasLogo: resolveHasLogo(a),
    });
    if (a.name) nameById.set(a.id, a.name);
  }
  for (const a of archivedResult.rows) {
    if (!byId.has(a.id)) {
      byId.set(a.id, {
        id: a.id,
        type: a.type,
        name: a.name,
        icon: a.icon ?? null,
        color: a.color ?? null,
        s3_link: a.s3_link ?? null,
        hasLogo: resolveHasLogo(a),
      });
    }
    if (a.name && !nameById.has(a.id)) nameById.set(a.id, a.name);
  }
  return { byId, nameById };
}

// Created inside createRoot so unmounting the first caller never disposes the
// shared resource. Also retries when a prior fetch failed or workspace changed
// before a reactive signal update fired.
export function useAccountsIndex(): Resource<IndexShape> {
  if (!sharedResource) {
    // Isolate module-level singleton reactivity inside createRoot to avoid owner warnings.
    createRoot((dispose) => {
      disposeSharedRoot = dispose;
      const query = createSafeQuery(
        () => getActiveWorkspaceId(),
        (wsId) => fetchAccountsIndex(wsId),
        { initialValue: { byId: new Map(), nameById: new Map() }, keepPreviousData: true },
      );
      const resource = () => query.data();
      Object.defineProperties(resource, {
        state: {
          enumerable: true,
          get() {
            const s = query.status();
            if (s === "idle") return "unresolved" as const;
            if (s === "initial") return "pending" as const;
            if (s === "refreshing") return "refreshing" as const;
            if (s === "error") return "errored" as const;
            return "ready" as const;
          },
        },
        loading: {
          enumerable: true,
          get() {
            return query.isFetching();
          },
        },
        error: {
          enumerable: true,
          get() {
            return query.error();
          },
        },
        latest: {
          enumerable: true,
          get() {
            return query.data();
          },
        },
      });
      sharedResource = resource as Resource<IndexShape>;
      sharedRefetch = query.refetch;
    });
  } else {
    const currentWsId = getActiveWorkspaceId();
    if (
      sharedRefetch &&
      !sharedResource.loading &&
      (currentWsId !== lastWsId || (currentWsId != null && lastAttemptFailed))
    ) {
      sharedRefetch();
    }
  }
  return sharedResource!;
}

/** Reset the module-level accounts index cache (intended for tests). */
export function resetAccountsIndex(): void {
  if (disposeSharedRoot) {
    disposeSharedRoot();
    disposeSharedRoot = undefined;
  }
  sharedResource = undefined;
  sharedRefetch = undefined;
  lastWsId = null;
  lastAttemptFailed = false;
}

export function resolveAccount(
  index: IndexShape | undefined,
  id: number | string | null | undefined,
): AvatarAccount | null {
  if (id == null) return null;
  const hit = index?.byId.get(id);
  if (hit) return hit;
  return { id, type: "external", icon: null, color: null, s3_link: null, hasLogo: false };
}

export function resolveAccountName(
  index: IndexShape | undefined,
  id: number | string | null | undefined,
): string | null {
  if (id == null) return null;
  return index?.nameById.get(id) ?? null;
}
