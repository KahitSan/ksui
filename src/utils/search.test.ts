import { describe, expect, it } from "vitest";
import {
  matchesAllSearchTokens,
  normalizeSearchText,
  tokenizeSearchQuery,
} from "./search";

describe("normalizeSearchText", () => {
  it("handles empty and nullish inputs", () => {
    expect(normalizeSearchText("")).toBe("");
    expect(normalizeSearchText("   \t\n  ")).toBe("");
    expect(normalizeSearchText(null)).toBe("");
    expect(normalizeSearchText(undefined)).toBe("");
  });

  it("strips diacritics, lowercases, and collapses whitespace", () => {
    expect(normalizeSearchText("  José   Ñúñez  ")).toBe("jose nunez");
    expect(normalizeSearchText("Lou   Ramo   Aguila")).toBe("lou ramo aguila");
  });

  it("normalizes punctuation runs to single spaces", () => {
    expect(normalizeSearchText("Aguila, Lou.")).toBe("aguila lou");
    expect(normalizeSearchText("Jean-Luc / Picard")).toBe("jean luc picard");
    expect(normalizeSearchText("!!! ... ---")).toBe("");
  });
});

describe("tokenizeSearchQuery", () => {
  it("returns an empty array for blank or punctuation-only queries", () => {
    expect(tokenizeSearchQuery("")).toEqual([]);
    expect(tokenizeSearchQuery("   ")).toEqual([]);
    expect(tokenizeSearchQuery(".,-!")).toEqual([]);
    expect(tokenizeSearchQuery(null)).toEqual([]);
    expect(tokenizeSearchQuery(undefined)).toEqual([]);
  });

  it("splits normalized words into tokens", () => {
    expect(tokenizeSearchQuery("  Lou   Aguila  ")).toEqual(["lou", "aguila"]);
    expect(tokenizeSearchQuery("José, Ñúñez")).toEqual(["jose", "nunez"]);
  });
});

describe("matchesAllSearchTokens", () => {
  it("matches everything when query is empty or has no searchable tokens", () => {
    expect(matchesAllSearchTokens("", "Lou Ramo Aguila")).toBe(true);
    expect(matchesAllSearchTokens("   ", "Lou Ramo Aguila")).toBe(true);
    expect(matchesAllSearchTokens("...", null)).toBe(true);
    expect(matchesAllSearchTokens(null, undefined)).toBe(true);
  });

  it("matches when middle names are skipped", () => {
    expect(matchesAllSearchTokens("lou aguila", "Lou Ramo Aguila")).toBe(true);
  });

  it("matches out-of-order tokens", () => {
    expect(matchesAllSearchTokens("aguila lou", "Lou Ramo Aguila")).toBe(true);
    expect(matchesAllSearchTokens("lou aguila", "aguila lou")).toBe(true);
  });

  it("matches partial tokens", () => {
    expect(matchesAllSearchTokens("lo agu", "Lou Ramo Aguila")).toBe(true);
  });

  it("ignores accents, case, punctuation, and extra spaces", () => {
    expect(matchesAllSearchTokens("  Lou   Aguila  ", "Lou Ramo Aguila")).toBe(true);
    expect(matchesAllSearchTokens("lou aguila", "  Aguila,   Lou!  ")).toBe(true);
    expect(matchesAllSearchTokens("jose nunez", "José R. Núñez")).toBe(true);
    expect(matchesAllSearchTokens("JOSE NUNEZ", "josé núñez")).toBe(true);
  });

  it("matches tokens spread across multiple fields", () => {
    expect(matchesAllSearchTokens("lou aguila", "Lou Ramo", "Aguila")).toBe(true);
    expect(matchesAllSearchTokens("lou 917", "Lou Ramo Aguila", null, "+63 917-555-0100")).toBe(true);
  });

  it("returns false when any token does not match or fields are empty", () => {
    expect(matchesAllSearchTokens("lou smith", "Lou Ramo Aguila")).toBe(false);
    expect(matchesAllSearchTokens("lou", "")).toBe(false);
    expect(matchesAllSearchTokens("lou", null, undefined)).toBe(false);
  });
});
