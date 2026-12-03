import { render, screen, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it } from "vitest";
import BarChart, { type BarChartPoint } from "./BarChart";

const points = (count: number): BarChartPoint[] =>
  Array.from({ length: count }, (_, i) => ({ label: `P${i + 1}`, value: i + 1 }));
const bars = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>(".ksui-bar-chart-track > i")].map((bar) => ({
    height: bar.style.height,
    bottom: bar.style.bottom,
  }));
const chart = () => screen.getByRole("list", { name: "Signups" });

describe("BarChart", () => {
  it("names the list and gives each bar its label and full value", () => {
    render(() => (
      <BarChart
        label="Signups"
        points={[{ label: "Jan", value: 1500 }]}
        format={(v) => `${v} full`}
        formatShort={(v) => `${v / 1000}k`}
      />
    ));
    const [item] = within(chart()).getAllByRole("listitem");
    expect(item.textContent).toContain("Jan");
    expect(item.textContent).toContain("1500 full");
    expect(item.querySelector("[aria-hidden]")!.textContent).toBe("1.5k");
    expect(item.title).toBe("Jan: 1500 full");
  });

  it("starts bars at zero and hangs a negative value below it", () => {
    const { container } = render(() => (
      <BarChart label="Signups" points={[{ label: "a", value: 30 }, { label: "b", value: -10 }]} />
    ));
    expect(bars(container)).toEqual([
      { height: "75%", bottom: "25%" },
      { height: "25%", bottom: "0%" },
    ]);
  });

  it("draws flat bars when every value is zero", () => {
    const { container } = render(() => (
      <BarChart label="Signups" points={[{ label: "a", value: 0 }]} />
    ));
    expect(bars(container)).toEqual([{ height: "0%", bottom: "0%" }]);
  });

  it("captions each bar up to 8, then only the first and last", () => {
    const [count, setCount] = createSignal(8);
    const { container } = render(() => <BarChart label="Signups" points={points(count())} />);
    expect(container.querySelector(".ksui-bar-chart-ends")).toBeNull();
    setCount(9);
    expect(chart().classList.contains("ksui-bar-chart-dense")).toBe(true);
    expect(container.querySelector(".ksui-bar-chart-ends")!.textContent).toBe("P1P9");
  });

  it("lists every value without hover", () => {
    const { container } = render(() => (
      <BarChart label="Signups" points={points(2)} allValuesLabel="Every value" />
    ));
    const details = container.querySelector("details")!;
    expect(details.querySelector("summary")!.textContent).toBe("Every value");
    expect(details.querySelectorAll("li")).toHaveLength(2);
  });

  it("says when there is no data", () => {
    render(() => <BarChart label="Signups" points={[]} />);
    expect(screen.getByText("No data yet.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("renders labels as text", () => {
    const { container } = render(() => (
      <BarChart label="Signups" points={[{ label: "<img src=x>", value: 1 }]} />
    ));
    expect(container.querySelector("img")).toBeNull();
  });
});
