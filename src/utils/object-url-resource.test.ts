import { createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createObjectUrlResource } from "./object-url-resource";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createObjectUrlResource", () => {
  it("loads a blob URL without suspending and revokes on source change and cleanup", async () => {
    const createSpy = vi.spyOn(URL, "createObjectURL").mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: url !== "/api/missing",
        blob: async () => new Blob([url], { type: "image/png" }),
      })),
    );

    let dispose!: () => void;
    const [href, setHref] = createSignal<string | null>("/api/a");
    const resource = createRoot((d) => {
      dispose = d;
      return createObjectUrlResource(href);
    });

    await vi.waitFor(() => {
      expect(resource()).toBe("blob:first");
      expect(resource.state).toBe("ready");
      expect(resource.loading).toBe(false);
    });
    expect(createSpy).toHaveBeenCalledTimes(1);

    setHref("/api/b");
    await vi.waitFor(() => {
      expect(resource()).toBe("blob:second");
    });
    expect(revokeSpy).toHaveBeenCalledWith("blob:first");

    setHref("/api/missing");
    await vi.waitFor(() => {
      expect(resource()).toBeNull();
    });
    expect(revokeSpy).toHaveBeenCalledWith("blob:second");

    dispose();
  });

  it("stays idle with null value when href is null", () => {
    let dispose!: () => void;
    const resource = createRoot((d) => {
      dispose = d;
      return createObjectUrlResource(() => null);
    });
    expect(resource()).toBeNull();
    expect(resource.state).toBe("unresolved");
    expect(resource.loading).toBe(false);
    dispose();
  });
});
