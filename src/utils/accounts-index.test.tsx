import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSignal } from "solid-js";
import { configureActiveWorkspace } from "./integration";
import { resetAccountsIndex, resolveAccount, resolveAccountName, useAccountsIndex } from "./accounts-index";

describe("accounts-index (KS-672)", () => {
  beforeEach(() => {
    resetAccountsIndex();
  });

  afterEach(() => {
    resetAccountsIndex();
    configureActiveWorkspace(() => null);
    vi.unstubAllGlobals();
  });

  it("preserves hasLogo and name from active and archived buckets", async () => {
    configureActiveWorkspace(() => 3);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("status=active")) {
          return new Response(
            JSON.stringify({
              data: [
                { id: 10, name: "GCash", type: "e_wallet", hasLogo: true, s3_link: "https://private/10" },
                { id: 11, name: "Cash", type: "cash", hasLogo: false, s3_link: null },
              ],
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            data: [{ id: 7, name: "Old Bank", type: "bank", hasLogo: true, s3_link: null }],
          }),
          { status: 200 },
        );
      }),
    );

    const index = useAccountsIndex();
    await vi.waitFor(() => {
      expect(index()?.byId.size).toBe(3);
    });

    expect(resolveAccount(index(), 10)?.hasLogo).toBe(true);
    expect(resolveAccountName(index(), 10)).toBe("GCash");
    expect(resolveAccount(index(), 11)?.hasLogo).toBe(false);
    expect(resolveAccount(index(), 7)?.hasLogo).toBe(true);
    expect(resolveAccountName(index(), 7)).toBe("Old Bank");
  });

  it("does not permanently cache a failed fetch and recovers on subsequent call", async () => {
    configureActiveWorkspace(() => 3);
    let attempt = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        attempt += 1;
        if (attempt <= 2) {
          return new Response(JSON.stringify({ error: "transient" }), { status: 500 });
        }
        return new Response(
          JSON.stringify({ data: [{ id: 10, name: "GCash", type: "e_wallet", hasLogo: true }] }),
          { status: 200 },
        );
      }),
    );

    const first = useAccountsIndex();
    await vi.waitFor(() => {
      expect(first.loading).toBe(false);
    });
    expect(first()?.byId.size).toBe(0);

    const second = useAccountsIndex();
    await vi.waitFor(() => {
      expect(resolveAccountName(second(), 10)).toBe("GCash");
    });
    expect(resolveAccount(second(), 10)?.hasLogo).toBe(true);
  });

  it("reloads cleanly when workspace transitions from pre-hydration null to active workspace", async () => {
    const [wsId, setWsId] = createSignal<number | null>(null);
    configureActiveWorkspace(() => wsId());
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("status=active")) {
          return new Response(
            JSON.stringify({ data: [{ id: 10, name: "GCash", type: "e_wallet", hasLogo: true }] }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }),
    );

    const index = useAccountsIndex();
    await vi.waitFor(() => expect(index.loading).toBe(false));
    expect(index()?.byId.size ?? 0).toBe(0);

    setWsId(3);
    await vi.waitFor(() => {
      expect(resolveAccountName(index(), 10)).toBe("GCash");
    });
  });
});
