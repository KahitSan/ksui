/**
 * Pure multi-token search helpers.
 *
 * Normalizes text by stripping combining diacritics (NFD), lowercasing,
 * replacing punctuation with spaces, and collapsing whitespace.
 */

const COMBINING_DIACRITICS = /[\u0300-\u036f]/g;
const NON_ALNUM_RUN = /[^\p{L}\p{N}]+/gu;

/** Normalize text for case-, accent-, and punctuation-insensitive search. */
export function normalizeSearchText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(COMBINING_DIACRITICS, "")
    .toLowerCase()
    .replace(NON_ALNUM_RUN, " ")
    .trim();
}

/** Split a search query into normalized non-empty tokens. */
export function tokenizeSearchQuery(query: string | null | undefined): string[] {
  const normalized = normalizeSearchText(query);
  return normalized ? normalized.split(" ") : [];
}

/**
 * True when every token in `query` appears somewhere across the given `fields`.
 * Empty, whitespace-only, or punctuation-only queries match everything.
 */
export function matchesAllSearchTokens(
  query: string | null | undefined,
  ...fields: Array<string | null | undefined>
): boolean {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return true;
  const haystack = fields.map(normalizeSearchText).filter(Boolean).join(" ");
  if (!haystack) return false;
  return tokens.every((token) => haystack.includes(token));
}
