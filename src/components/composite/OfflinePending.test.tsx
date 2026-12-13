import { afterEach, expect, it } from "vitest";
import { cleanup, render, waitFor } from "@solidjs/testing-library";
import OfflinePending from "./OfflinePending";

afterEach(() => {
  cleanup();
  delete (window as unknown as { __ksOffline?: unknown }).__ksOffline;
});

function host(list: unknown[]) {
  (window as unknown as { __ksOffline: unknown }).__ksOffline = {
    changes: async () => list,
    on: () => () => {},
  };
}

it("shows nothing outside the host", () => {
  const screen = render(() => <OfflinePending plugin="finance" />);
  expect(screen.queryByTestId("offline-pending")).toBeNull();
});

it("lists what waits, with the reason of one that needs the user", async () => {
  host([
    { id: "1", action: "create payables", status: "pending", label: "Meralco · 250" },
    { id: "2", action: "create payees", status: "failed", error: "Name is required" },
  ]);
  const screen = render(() => <OfflinePending plugin="finance" />);
  await waitFor(() => expect(screen.getByTestId("offline-pending")).toBeTruthy());
  expect(screen.getByText("Meralco · 250")).toBeTruthy();
  expect(screen.getByText("Not synced yet")).toBeTruthy();
  expect(screen.getByText("Name is required")).toBeTruthy();
});
