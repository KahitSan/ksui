import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@solidjs/testing-library";
import {
  findSearchTokenRanges,
  highlightMatch,
  highlightSearchTokens,
  HighlightedText,
} from "./highlight";

afterEach(() => {
  cleanup();
});

function renderHighlighted(
  text: string,
  query: string | null | undefined,
  markClass?: string,
) {
  const { container } = render(() => (
    <span>{highlightSearchTokens(text, query, markClass)}</span>
  ));
  const markEls = Array.from(container.querySelectorAll("mark"));
  const marks = markEls.map((m) => m.textContent);
  return { container, markEls, marks };
}

describe("highlightSearchTokens", () => {
  it("applies default .ksui-mark with injected theme-aware CSS and supports markClass override", () => {
    // Runs first because test setup strips <style> tags between tests while injectCSS dedups by id.
    const def = renderHighlighted("Lou Aguila", "aguila");
    expect(def.markEls[0].className).toBe("ksui-mark");
    const styleEl = document.getElementById("ksui-mark-style");
    expect(styleEl).not.toBeNull();
    expect(styleEl?.textContent).toContain("--ks-warning");
    expect(styleEl?.textContent).toContain("color:inherit");

    const custom = renderHighlighted("Lou Aguila", "aguila", "custom-mark");
    expect(custom.markEls[0].className).toBe("custom-mark");
  });

  it("returns no ranges and plain text for empty, whitespace, or punctuation-only queries", () => {
    expect(findSearchTokenRanges("Lou Ramo Aguila", "")).toEqual([]);
    expect(findSearchTokenRanges("Lou Ramo Aguila", "   ")).toEqual([]);
    expect(findSearchTokenRanges("Lou Ramo Aguila", ".,-!()[]")).toEqual([]);
    expect(findSearchTokenRanges("Lou Ramo Aguila", null)).toEqual([]);
    expect(findSearchTokenRanges("Lou Ramo Aguila", undefined)).toEqual([]);

    const { container, marks } = renderHighlighted("Lou Ramo Aguila", "");
    expect(marks).toEqual([]);
    expect(container.textContent).toBe("Lou Ramo Aguila");
  });

  it("highlights case-insensitive and accent-insensitive matches", () => {
    const { container, marks } = renderHighlighted("José Peña", "jose pena");
    expect(marks).toEqual(["José", "Peña"]);
    expect(container.textContent).toBe("José Peña");

    const accentedQuery = renderHighlighted("Lou Ramo Aguila", "lóu aguila");
    expect(accentedQuery.marks).toEqual(["Lou", "Aguila"]);
  });

  it("highlights out-of-order and skipped-middle-word tokens in original order", () => {
    const { container, marks } = renderHighlighted("Lou Ramo Aguila", "aguila, lou");
    expect(marks).toEqual(["Lou", "Aguila"]);
    expect(container.textContent).toBe("Lou Ramo Aguila");
  });

  it("merges overlapping and repeated token matches without duplicating text", () => {
    const overlap = renderHighlighted("abcdef", "abc bcd");
    expect(overlap.marks).toEqual(["abcd"]);
    expect(overlap.container.textContent).toBe("abcdef");

    const repeated = renderHighlighted("aaa", "aa");
    expect(repeated.marks).toEqual(["aaa"]);
    expect(repeated.container.textContent).toBe("aaa");

    const adjacent = renderHighlighted("BDO Checking Account", "do che");
    expect(adjacent.marks).toEqual(["DO", "Che"]);
    expect(adjacent.container.textContent).toBe("BDO Checking Account");
  });

  it("does not crash on regex special characters", () => {
    expect(() =>
      findSearchTokenRanges("Office (Main) [v1.2]", "( [ . * + ? ^ $ \\"),
    ).not.toThrow();
    const { marks } = renderHighlighted("Office (Main) [v1.2]", "main v1.2");
    expect(marks).toEqual(["Main", "v1", "2"]);
  });

  it("renders HTML-like text safely as text nodes with no injected elements", () => {
    const payload = "<img src=x onerror=alert(1)> Lou Aguila";
    const { container, marks } = renderHighlighted(payload, "lou aguila");
    expect(container.querySelector("img")).toBeNull();
    expect(marks).toEqual(["Lou", "Aguila"]);
    expect(container.textContent).toBe(payload);
  });

  it("preserves decomposed combining marks inside the highlighted span", () => {
    const decomposed = "Jose\u0301 Pen\u0303a";
    const { marks, container } = renderHighlighted(decomposed, "jose pena");
    expect(marks).toEqual(["Jose\u0301", "Pen\u0303a"]);
    expect(container.textContent).toBe(decomposed);
  });

  it("keeps character offsets accurate after surrogate-pair characters", () => {
    const { marks, container } = renderHighlighted("💳 BDO Checking", "bdo check");
    expect(marks).toEqual(["BDO", "Check"]);
    expect(container.textContent).toBe("💳 BDO Checking");
  });
});

describe("highlightMatch / HighlightedText", () => {
  it("highlights substring matches with .ksui-mark", () => {
    const { container } = render(() => (
      <span>
        {highlightMatch("Cash On Hand", "on")}
        <HighlightedText text="Petty Cash" query="cash" />
      </span>
    ));
    const marks = Array.from(container.querySelectorAll("mark.ksui-mark")).map(
      (m) => m.textContent,
    );
    expect(marks).toEqual(["On", "Cash"]);
  });
});
