// Search-match highlighting + tiny string-match helpers. Ported into ksui from
// the former host kit so the library is self-contained: ComboBox and
// MarkdownNotes used to import `highlightMatch` from the host UI kit; they now
// import it from here. Pure functions plus a `<mark>` wrapper.
//
// The default highlight tint ships as injected CSS (a `.ksui-mark` class) so the
// library carries no Tailwind dependency — like Button/ProgressBar, the keyframe
// /helper class is added once per page via a runtime <style> tag. Callers can
// still pass their own `markClass` to override.

import { type JSX } from "solid-js";
import { injectCSS } from "./inject-css";
import { tokenizeSearchQuery } from "./search";

const MARK_STYLE_ID = "ksui-mark-style";
const COMBINING_DIACRITIC = /[\u0300-\u036f]/;
const NON_ALNUM_CHAR = /[^\p{L}\p{N}]/u;

export interface SearchTokenRange {
  start: number;
  end: number;
}

function ensureMarkStyle(): void {
  injectCSS(
    MARK_STYLE_ID,
    `.ksui-mark{background-color:color-mix(in srgb, var(--ks-warning, #f59e0b) 32%, transparent);color:inherit;border-radius:2px;padding-inline:1px;font-weight:600;}`,
  );
}

/** Case-insensitive substring test. Empty query matches everything. */
export function matchesQuery(text: string | null | undefined, query: string): boolean {
  if (!query) return true;
  if (!text) return false;
  return text.toLowerCase().includes(query.toLowerCase());
}

/** True when the query matches any of the given fields. */
export function matchesAny(query: string, ...fields: (string | null | undefined)[]): boolean {
  if (!query) return true;
  return fields.some((f) => matchesQuery(f, query));
}

/**
 * Wrap every case-insensitive occurrence of `query` inside `text` in a `<mark>`.
 * Pass `markClass` to override the default `.ksui-mark` tint.
 */
export function highlightMatch(text: string, query: string, markClass?: string): JSX.Element {
  if (!query || !text) return <>{text}</>;
  if (!markClass) ensureMarkStyle();
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const out: JSX.Element[] = [];
  let i = 0;
  let idx = lower.indexOf(q, i);
  let key = 0;
  while (idx !== -1) {
    if (idx > i) out.push(<>{text.slice(i, idx)}</>);
    out.push(
      <mark class={markClass ?? "ksui-mark"} data-key={key++}>
        {text.slice(idx, idx + q.length)}
      </mark>,
    );
    i = idx + q.length;
    idx = lower.indexOf(q, i);
  }
  if (i < text.length) out.push(<>{text.slice(i)}</>);
  return <>{out}</>;
}

/** Component form of {@link highlightMatch}. */
export function HighlightedText(props: { text: string; query: string; markClass?: string }): JSX.Element {
  return <>{highlightMatch(props.text, props.query, props.markClass)}</>;
}

/**
 * Find merged character ranges in `text` matching any normalized token from `query`.
 * Uses `indexOf` over a parallel normalized string so special regex chars cannot throw.
 */
export function findSearchTokenRanges(
  text: string,
  query: string | null | undefined,
): SearchTokenRange[] {
  const tokens = [...new Set(tokenizeSearchQuery(query))];
  if (!text || tokens.length === 0) return [];

  let norm = "";
  const normToOrigStart: number[] = [];
  const normToOrigEnd: number[] = [];

  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i)!;
    const origStart = i;
    const origEnd = i + (cp > 0xffff ? 2 : 1);
    const decomposed = text.slice(origStart, origEnd).normalize("NFD");

    for (let j = 0; j < decomposed.length; j++) {
      const ch = decomposed[j];
      if (COMBINING_DIACRITIC.test(ch)) {
        // Keep decomposed combining marks inside the preceding base character's span.
        if (
          normToOrigEnd.length > 0 &&
          origStart === normToOrigEnd[normToOrigEnd.length - 1]
        ) {
          normToOrigEnd[normToOrigEnd.length - 1] = origEnd;
        }
        continue;
      }
      const lower = ch.toLowerCase();
      if (NON_ALNUM_CHAR.test(lower)) {
        if (norm.length > 0 && norm[norm.length - 1] !== " ") {
          norm += " ";
          normToOrigStart.push(origStart);
          normToOrigEnd.push(origEnd);
        }
      } else {
        for (let k = 0; k < lower.length; k++) {
          norm += lower[k];
          normToOrigStart.push(origStart);
          normToOrigEnd.push(origEnd);
        }
      }
    }
    i = origEnd;
  }

  if (!norm) return [];

  const ranges: SearchTokenRange[] = [];
  for (const token of tokens) {
    let from = 0;
    while (from <= norm.length - token.length) {
      const idx = norm.indexOf(token, from);
      if (idx === -1) break;
      ranges.push({
        start: normToOrigStart[idx],
        end: normToOrigEnd[idx + token.length - 1],
      });
      from = idx + 1;
    }
  }

  if (ranges.length === 0) return [];
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: SearchTokenRange[] = [{ ...ranges[0] }];
  for (let i = 1; i < ranges.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = ranges[i];
    if (curr.start <= prev.end) {
      if (curr.end > prev.end) prev.end = curr.end;
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * Wrap every normalized match for tokens in `query` inside `<mark>`.
 * Returns JSX text nodes only (no `innerHTML`). Pass `markClass` to override `.ksui-mark`.
 */
export function highlightSearchTokens(
  text: string,
  query: string | null | undefined,
  markClass?: string,
): JSX.Element {
  const ranges = findSearchTokenRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;
  if (!markClass) ensureMarkStyle();

  const parts: JSX.Element[] = [];
  let cursor = 0;
  let key = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      parts.push(text.slice(cursor, r.start));
    }
    parts.push(
      <mark class={markClass ?? "ksui-mark"} data-key={key++}>
        {text.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  }
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return <>{parts}</>;
}
