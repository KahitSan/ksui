import { createEffect, onCleanup, type Resource } from "solid-js";
import { createSafeQuery } from "./safe-query";

export interface ObjectUrlOptions {
  /** Extra fetch init, merged after `credentials: "include"` (e.g. tenant headers). */
  init?: RequestInit;
}

/**
 * Fetch a (typically authed, same-origin) resource and expose it as an object
 * URL (`blob:`) for an `<img src>` / `<a href>`. This is the proxy/blob pattern
 * for a privately-stored asset: the bytes come back through an app route that
 * enforces auth/ownership, never a public or signed third-party URL, so the
 * rendered src is a clean same-origin `blob:`, the storage origin is never
 * exposed, and there is no leakable bearer link.
 *
 * Backed by `createSafeQuery` so reading `url()` never suspends an ancestor
 * `<Suspense>` boundary. Returns a `Resource`-compatible accessor (`url()`,
 * `url.loading`, `url.latest`, `url.state`, `url.error`).
 */
export function createObjectUrlResource(
  href: () => string | null | undefined,
  options: ObjectUrlOptions = {},
): Resource<string | null> {
  const query = createSafeQuery(
    () => href() || null,
    async (src, ctx) => {
      const res = await fetch(src, {
        credentials: "include",
        ...options.init,
        signal: options.init?.signal ?? ctx.signal,
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    },
    { initialValue: null, keepPreviousData: false, dedupeInFlight: false },
  );

  // Revoke the previous object URL when the resolved value changes, and the
  // final one on unmount. During a refetch the query holds its prior value
  // (cur === prev), so an in-flight reload doesn't revoke a URL still on screen.
  let prev: string | null = null;
  createEffect(() => {
    const cur = query.data() ?? null;
    if (prev && prev !== cur) URL.revokeObjectURL(prev);
    prev = cur;
  });
  onCleanup(() => {
    if (prev) URL.revokeObjectURL(prev);
  });

  const url = () => query.data() ?? null;
  Object.defineProperties(url, {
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
        return query.data() ?? null;
      },
    },
  });

  return url as Resource<string | null>;
}
