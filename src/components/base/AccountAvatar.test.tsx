import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import AccountAvatar, { clearAccountLogoCache, resetAccountLogoCache } from "./AccountAvatar";
import { configureActiveWorkspace } from "../../utils/integration";

describe("AccountAvatar (KS-672)", () => {
  beforeEach(() => {
    resetAccountLogoCache();
    configureActiveWorkspace(() => 3);
  });

  afterEach(() => {
    cleanup();
    resetAccountLogoCache();
    configureActiveWorkspace(() => null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fetches /api/financial-accounts/:id/logo/raw with X-Workspace-Id as a blob URL and falls back to icon on error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Blob(["webp"], { type: "image/webp" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http://localhost/gcash-10");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    render(() => (
      <AccountAvatar
        account={{
          id: 10,
          name: "GCash",
          type: "e_wallet",
          hasLogo: true,
          s3_link: "https://cdn.hilinga.com/uploads/financial-accounts/3/gcash.webp",
        }}
        size={24}
      />
    ));

    await vi.waitFor(() => {
      const img = screen.getByTestId("account-avatar-10").querySelector("img");
      expect(img).toBeTruthy();
      expect(img!.getAttribute("src")).toBe("blob:http://localhost/gcash-10");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/financial-accounts/10/logo/raw",
      expect.objectContaining({
        credentials: "include",
        headers: { "X-Workspace-Id": "3" },
      }),
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);

    const img = screen.getByTestId("account-avatar-10").querySelector("img")!;
    fireEvent.error(img);
    expect(screen.getByTestId("account-avatar-10").querySelector("img")).toBeNull();
    expect(screen.getByTestId("account-avatar-10").querySelector("svg")).toBeTruthy();
  });

  it("does not render an img or request /logo/raw when hasLogo is false", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(() => (
      <AccountAvatar
        account={{
          id: 11,
          name: "Cash in the office",
          type: "cash",
          hasLogo: false,
          icon: "banknote",
          color: "var(--ks-success, #10b981)",
        }}
        size={24}
      />
    ));

    const chip = screen.getByTestId("account-avatar-11");
    expect(chip.querySelector("img")).toBeNull();
    expect(chip.querySelector("svg")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders user profile photo and falls back to initials SVG on error", () => {
    render(() => (
      <AccountAvatar
        account={{
          id: 0,
          type: "user",
          name: "Luis Edward Miranda",
          image: "https://lh3.googleusercontent.com/a/luis-photo",
        }}
        size={28}
      />
    ));

    const img = screen.getByTestId("account-avatar-0").querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://lh3.googleusercontent.com/a/luis-photo");

    fireEvent.error(img);
    expect(img.getAttribute("src")).toContain("data:image/svg+xml;utf8,");
    expect(decodeURIComponent(img.getAttribute("src")!)).toContain(">LM<");
  });

  it("renders initials SVG directly when user has no profile photo", () => {
    render(() => (
      <AccountAvatar
        account={{ id: 0, type: "user", name: "Luis Edward Miranda", image: null }}
        size={28}
      />
    ));

    const img = screen.getByTestId("account-avatar-0").querySelector("img")!;
    expect(decodeURIComponent(img.getAttribute("src")!)).toContain(">LM<");
  });

  it("accepts same-origin and opaque stub blob: URLs for user variant image", () => {
    const sameOriginBlob = `blob:${window.location.origin}/account-picture-2`;
    render(() => (
      <>
        <AccountAvatar
          account={{ id: 2, type: "user", name: "Sample bank", image: sameOriginBlob }}
          size={24}
        />
        <AccountAvatar
          account={{ id: 3, type: "user", name: "Stub bank", image: "blob:sample-1" }}
          size={24}
        />
      </>
    ));

    expect(screen.getByTestId("account-avatar-2").querySelector("img")!.getAttribute("src")).toBe(
      sameOriginBlob,
    );
    expect(screen.getByTestId("account-avatar-3").querySelector("img")!.getAttribute("src")).toBe(
      "blob:sample-1",
    );
  });

  it("rejects cross-origin and nested-scheme blob: URLs for user variant image", () => {
    render(() => (
      <>
        <AccountAvatar
          account={{
            id: 4,
            type: "user",
            name: "Cross Origin",
            image: "blob:https://evil.example.com/uuid",
          }}
          size={24}
        />
        <AccountAvatar
          account={{
            id: 5,
            type: "user",
            name: "Nested Scheme",
            image: "blob:javascript:alert(1)",
          }}
          size={24}
        />
      </>
    ));

    expect(
      decodeURIComponent(
        screen.getByTestId("account-avatar-4").querySelector("img")!.getAttribute("src")!,
      ),
    ).toContain(">CO<");
    expect(
      decodeURIComponent(
        screen.getByTestId("account-avatar-5").querySelector("img")!.getAttribute("src")!,
      ),
    ).toContain(">NS<");
  });

  it("caches 404 responses for 60s across remounts and renders the fallback icon cleanly", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn().mockImplementation(
        async () => new Response(JSON.stringify({ error: "Object not found" }), { status: 404 }),
      );
      vi.stubGlobal("fetch", fetchMock);

      const account = {
        id: 9,
        name: "BDO",
        type: "bank",
        hasLogo: true,
        icon: "landmark",
      };

      for (let i = 0; i < 5; i++) {
        render(() => <AccountAvatar account={account} size={24} />);
        await Promise.resolve();
        await Promise.resolve();
        const chip = screen.getByTestId("account-avatar-9");
        expect(chip.querySelector("img")).toBeNull();
        expect(chip.querySelector("svg")).toBeTruthy();
        cleanup();
      }

      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Advancing past the 60s TTL expires the negative cache and triggers a fresh fetch.
      vi.advanceTimersByTime(60_001);
      render(() => <AccountAvatar account={account} size={24} />);
      await Promise.resolve();
      await Promise.resolve();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("caches 410 responses and clears immediately on clearAccountLogoCache(accountId) without evicting siblings", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 410 }))
      .mockResolvedValueOnce(
        new Response(new Blob(["webp-10"], { type: "image/webp" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(new Blob(["webp-9"], { type: "image/webp" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:http://localhost/gcash-10")
      .mockReturnValueOnce("blob:http://localhost/bdo-9");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const account9 = { id: 9, name: "BDO", type: "bank", hasLogo: true };
    const account10 = { id: 10, name: "GCash", type: "e_wallet", hasLogo: true };

    render(() => <AccountAvatar account={account9} size={24} />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    cleanup();

    // Populate sibling account 10 positive cache.
    render(() => <AccountAvatar account={account10} size={24} />);
    await vi.waitFor(() => {
      expect(screen.getByTestId("account-avatar-10").querySelector("img")).toBeTruthy();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    cleanup();

    // Account 9 is still negative-cached before invalidation.
    render(() => <AccountAvatar account={account9} size={24} />);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    cleanup();

    // Invalidation clears account 9 only; account 10 stays cached and unrevoked.
    clearAccountLogoCache(9);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    render(() => (
      <>
        <AccountAvatar account={account9} size={24} />
        <AccountAvatar account={account10} size={24} />
      </>
    ));
    await vi.waitFor(() => {
      const img9 = screen.getByTestId("account-avatar-9").querySelector("img");
      const img10 = screen.getByTestId("account-avatar-10").querySelector("img");
      expect(img9?.getAttribute("src")).toBe("blob:http://localhost/bdo-9");
      expect(img10?.getAttribute("src")).toBe("blob:http://localhost/gcash-10");
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(createObjectURL).toHaveBeenCalledTimes(2);
  });

  it("does not negative-cache transient 502/503 responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        new Response(new Blob(["webp"], { type: "image/webp" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http://localhost/gcash-10");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const account = { id: 10, name: "GCash", type: "e_wallet", hasLogo: true };

    render(() => <AccountAvatar account={account} size={24} />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    // Flush the fetch promise + finally() microtasks so the in-flight slot clears.
    await new Promise((resolve) => setTimeout(resolve, 0));
    cleanup();

    render(() => <AccountAvatar account={account} size={24} />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 0));
    cleanup();

    render(() => <AccountAvatar account={account} size={24} />);
    await vi.waitFor(() => {
      const img = screen.getByTestId("account-avatar-10").querySelector("img");
      expect(img).toBeTruthy();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("scopes negative cache entries per active tenant so switching tenants does not leak", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(new Blob(["webp"], { type: "image/webp" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http://localhost/ws4-9");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const account = { id: 9, name: "BDO", type: "bank", hasLogo: true };

    configureActiveWorkspace(() => 3);
    render(() => <AccountAvatar account={account} size={24} />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    cleanup();

    configureActiveWorkspace(() => 4);
    render(() => <AccountAvatar account={account} size={24} />);
    await vi.waitFor(() => {
      const img = screen.getByTestId("account-avatar-9").querySelector("img");
      expect(img).toBeTruthy();
      expect(img!.getAttribute("src")).toBe("blob:http://localhost/ws4-9");
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
