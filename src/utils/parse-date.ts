// Natural-language date parser + date string formatters.
//
// Ported verbatim from the host DatePicker's `parse-date.ts` so ksui's
// DatePicker carries no host dependency. Pure functions, no UI, no framework —
// depends on nothing. Lives in utils/ (not components/) because it renders
// nothing; the DatePicker component calls it.
//
// Handles: "dec 3", "december 3", "decem 3", "now", "today", "yesterday",
// "last week", "last month", "next friday", typo correction, and optional time.
// Returns { date: string (YYYY-MM-DD), time?: string (HH:MM) } or null.

export interface ParsedDate {
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM (24h)
  label?: string; // human-readable label for what was parsed
}

// ── Month names + fuzzy matching ──────────────────────────────────────────────

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

const MONTH_ABBREVS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

// Day-of-week names for "next friday" etc.
const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

const WEEKDAY_ABBREVS: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

// ── Levenshtein distance (for typo correction) ───────────────────────────────

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[m][n];
}

/**
 * Match input against month names with typo tolerance.
 * Tries: exact prefix match first, then fuzzy match (Levenshtein ≤ 2).
 */
function matchMonth(input: string): number | null {
  const lower = input.toLowerCase();

  // Exact abbreviation
  if (MONTH_ABBREVS[lower] !== undefined) return MONTH_ABBREVS[lower];

  // Prefix match (e.g. "decem" → december, "janu" → january)
  for (let i = 0; i < MONTHS.length; i++) {
    if (MONTHS[i].startsWith(lower) && lower.length >= 3) return i;
  }

  // Fuzzy match — only if input is 4+ chars to avoid false positives
  if (lower.length >= 4) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < MONTHS.length; i++) {
      // Compare against full name and against same-length prefix
      const full = MONTHS[i];
      const prefix = full.slice(0, lower.length);
      const distFull = levenshtein(lower, full);
      const distPrefix = levenshtein(lower, prefix);
      const dist = Math.min(distFull, distPrefix);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    // Allow up to 2 edits
    if (bestDist <= 2) return bestIdx;
  }

  return null;
}

/**
 * Match input against weekday names with typo tolerance.
 */
function matchWeekday(input: string): number | null {
  const lower = input.toLowerCase();

  if (WEEKDAY_ABBREVS[lower] !== undefined) return WEEKDAY_ABBREVS[lower];

  for (let i = 0; i < WEEKDAYS.length; i++) {
    if (WEEKDAYS[i].startsWith(lower) && lower.length >= 3) return i;
  }

  if (lower.length >= 4) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < WEEKDAYS.length; i++) {
      const full = WEEKDAYS[i];
      const prefix = full.slice(0, lower.length);
      const dist = Math.min(levenshtein(lower, full), levenshtein(lower, prefix));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestDist <= 2) return bestIdx;
  }

  return null;
}

// ── Time parsing ──────────────────────────────────────────────────────────────

function parseTime(input: string): { hours: number; minutes: number } | null {
  const cleaned = input.trim().toLowerCase();
  const patterns: [RegExp, (m: RegExpMatchArray) => { hours: number; minutes: number } | null][] = [
    // 5pm, 5:30pm, 12:45am
    [
      /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/,
      (m) => {
        let h = parseInt(m[1], 10);
        const min = parseInt(m[2] || "0", 10);
        const period = m[3];
        if (period === "pm" && h !== 12) h += 12;
        if (period === "am" && h === 12) h = 0;
        return h < 24 && min < 60 ? { hours: h, minutes: min } : null;
      },
    ],
    // 17:00, 09:30
    [
      /^(\d{1,2}):(\d{2})$/,
      (m) => {
        const h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        return h < 24 && min < 60 ? { hours: h, minutes: min } : null;
      },
    ],
    // 1730
    [
      /^(\d{2})(\d{2})$/,
      (m) => {
        const h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        return h < 24 && min < 60 ? { hours: h, minutes: min } : null;
      },
    ],
  ];

  for (const [re, handler] of patterns) {
    const match = cleaned.match(re);
    if (match) return handler(match);
  }
  return null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export interface ParseDateOptions {
  /** Optional IANA time zone (e.g. "Asia/Manila"). Omit to use the runtime's local time zone. */
  timeZone?: string;
}

export interface FormatDateDisplayOptions extends ParseDateOptions {
  alwaysShowYear?: boolean;
}

export interface CalendarDateParts {
  year: number;
  month: number; // 0-indexed (0..11)
  day: number;
}

/** Extract calendar year/month(0-indexed)/day in `timeZone`, or local TZ when omitted. */
export function getCalendarDate(date: Date, timeZone?: string): CalendarDateParts {
  if (!timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
    };
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value) - 1;
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return { year, month, day };
}

function formatCalendarParts(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function calendarDateToUtcDate(p: CalendarDateParts): Date {
  return new Date(Date.UTC(p.year, p.month, p.day, 12));
}

function utcDateToStr(d: Date): string {
  return formatCalendarParts(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Calendar "YYYY-MM-DD" for `ref` (default now) in `timeZone` (or local TZ when omitted). */
export function todayDateStr(timeZone?: string, ref: Date = new Date()): string {
  const p = getCalendarDate(ref, timeZone);
  return formatCalendarParts(p.year, p.month, p.day);
}

/** Calendar "YYYY-MM-DD" offset by `days` (negative = past) in `timeZone` (or local TZ). */
export function offsetDateStr(days: number, timeZone?: string, ref: Date = new Date()): string {
  const d = calendarDateToUtcDate(getCalendarDate(ref, timeZone));
  d.setUTCDate(d.getUTCDate() + days);
  return utcDateToStr(d);
}

/** Calendar "YYYY-MM-DD" offset by `months` (negative = past) in `timeZone` (or local TZ). */
export function offsetMonthDateStr(months: number, timeZone?: string, ref: Date = new Date()): string {
  const d = calendarDateToUtcDate(getCalendarDate(ref, timeZone));
  d.setUTCMonth(d.getUTCMonth() + months);
  return utcDateToStr(d);
}

function toDateStr(d: Date): string {
  return formatCalendarParts(d.getFullYear(), d.getMonth(), d.getDate());
}

function toTimeStr(h: number, m: number): string {
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Fuzzy match relative keywords. Returns a day offset (-1, 0, +1) or null.
 */
function matchRelativeOffset(word: string): number | null {
  const candidates: [string[], number][] = [
    [["now", "today", "tdy"], 0],
    [["yesterday", "yest", "yesterdy", "yestrday"], -1],
    [["tomorrow", "tmr", "tmrw", "tomorow", "tommorow", "tmrow"], 1],
  ];

  const lower = word.toLowerCase();

  for (const [aliases, offset] of candidates) {
    for (const alias of aliases) {
      if (alias === lower) return offset;
      // Fuzzy: allow 1-2 char edits for words 4+ chars
      if (lower.length >= 4 && levenshtein(lower, alias) <= 2) return offset;
    }
  }

  return null;
}

// ── Main parser ──────────────────────────────────────────────────────────────

function relativeWeekday(nowParts: CalendarDateParts, direction: number, wd: number): Date {
  const d = calendarDateToUtcDate(nowParts);
  const currentDay = d.getUTCDay();
  let diff: number;
  if (direction === -1) {
    diff = currentDay - wd;
    if (diff <= 0) diff += 7;
    d.setUTCDate(d.getUTCDate() - diff);
  } else {
    diff = wd - currentDay;
    if (diff <= 0) diff += 7;
    d.setUTCDate(d.getUTCDate() + diff);
  }
  return d;
}

/**
 * Handle "last X" / "next X" patterns ("last week", "next friday", "last month").
 * Returns a ParsedDate when tokens[0] is "last"/"next" and a subject resolves,
 * otherwise null (caller falls through to other patterns).
 */
function parseRelativeDirection(tokens: string[], nowParts: CalendarDateParts): ParsedDate | null {
  const direction = tokens[0] === "last" ? -1 : 1;
  const subject = tokens.slice(1).join(" ");

  let datePart: Date | null = null;
  let label = "";

  if (subject === "week") {
    const d = calendarDateToUtcDate(nowParts);
    d.setUTCDate(d.getUTCDate() + direction * 7);
    datePart = d;
    label = `${tokens[0]} week`;
  } else if (subject === "month") {
    const d = calendarDateToUtcDate(nowParts);
    d.setUTCMonth(d.getUTCMonth() + direction);
    datePart = d;
    label = `${tokens[0]} month`;
  } else if (subject === "year") {
    const d = calendarDateToUtcDate(nowParts);
    d.setUTCFullYear(d.getUTCFullYear() + direction);
    datePart = d;
    label = `${tokens[0]} year`;
  } else {
    // "last friday", "next monday"
    const wd = matchWeekday(subject);
    if (wd !== null) {
      datePart = relativeWeekday(nowParts, direction, wd);
      label = `${tokens[0]} ${WEEKDAYS[wd]}`;
    }
  }

  if (!datePart) return null;

  // Check for trailing time token
  let timePart: { hours: number; minutes: number } | null = null;
  if (tokens.length > 2) {
    const timeCandidate = tokens.slice(2).join("");
    timePart = parseTime(timeCandidate);
  }

  const result: ParsedDate = { date: utcDateToStr(datePart), label };
  if (timePart) result.time = toTimeStr(timePart.hours, timePart.minutes);
  return result;
}

/**
 * Parse the optional trailing year/time tokens shared by the "month day" and
 * "day month" patterns. Starts at startIdx and scans to the end of tokens.
 */
function parseTrailingYearTime(
  tokens: string[],
  startIdx: number,
  defaultYear: number,
): { year: number; timePart: { hours: number; minutes: number } | null } {
  let year = defaultYear;
  let timePart: { hours: number; minutes: number } | null = null;
  let tokenIdx = startIdx;

  while (tokenIdx < tokens.length) {
    const tok = tokens[tokenIdx];
    // 4-digit year
    if (/^\d{4}$/.test(tok)) {
      year = parseInt(tok, 10);
      tokenIdx++;
      continue;
    }
    // Try as time
    const t = parseTime(tok);
    if (t) {
      timePart = t;
      tokenIdx++;
      continue;
    }
    // Try joining remaining as time (e.g. "7" "pm" → "7pm")
    const joined = tokens.slice(tokenIdx).join("");
    const t2 = parseTime(joined);
    if (t2) {
      timePart = t2;
      break;
    }
    tokenIdx++;
  }

  return { year, timePart };
}

/**
 * Handle "month day [year] [time]" pattern ("dec 3", "december 3 2025", "dec 3 7pm").
 * Returns a ParsedDate when tokens[0] matches a month and the day is valid,
 * otherwise null.
 */
function parseMonthDay(tokens: string[], nowParts: CalendarDateParts): ParsedDate | null {
  const monthIdx = matchMonth(tokens[0]);
  if (monthIdx === null) return null;

  let day = 0;
  let tokenIdx = 1;

  // Parse day
  if (tokenIdx < tokens.length) {
    const dayMatch = tokens[tokenIdx].match(/^(\d{1,2})(st|nd|rd|th)?$/);
    if (dayMatch) {
      day = parseInt(dayMatch[1], 10);
      tokenIdx++;
    }
  }

  // If no day provided, default to 1st
  if (day === 0) day = 1;

  // Parse optional year or time
  const { year, timePart } = parseTrailingYearTime(tokens, tokenIdx, nowParts.year);

  // Validate day
  const maxDay = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  if (day < 1 || day > maxDay) return null;

  const yearSuffix = year !== nowParts.year ? `, ${year}` : "";
  const label = `${MONTHS[monthIdx].slice(0, 3)} ${day}${yearSuffix}`;

  const result: ParsedDate = { date: formatCalendarParts(year, monthIdx, day), label };
  if (timePart) result.time = toTimeStr(timePart.hours, timePart.minutes);
  return result;
}

/**
 * Handle "day month [year] [time]" pattern ("3 dec", "15 january").
 * Returns a ParsedDate when tokens[0] is a day and tokens[1] a month, else null.
 */
function parseDayMonth(tokens: string[], nowParts: CalendarDateParts): ParsedDate | null {
  const dayMatch = tokens[0].match(/^(\d{1,2})(st|nd|rd|th)?$/);
  if (!dayMatch) return null;

  const mIdx = matchMonth(tokens[1]);
  if (mIdx === null) return null;

  const day = parseInt(dayMatch[1], 10);
  const { year, timePart } = parseTrailingYearTime(tokens, 2, nowParts.year);

  const maxDay = new Date(Date.UTC(year, mIdx + 1, 0)).getUTCDate();
  if (day < 1 || day > maxDay) return null;

  const yearSuffix = year !== nowParts.year ? `, ${year}` : "";
  const label = `${MONTHS[mIdx].slice(0, 3)} ${day}${yearSuffix}`;
  const result: ParsedDate = { date: formatCalendarParts(year, mIdx, day), label };
  if (timePart) result.time = toTimeStr(timePart.hours, timePart.minutes);
  return result;
}

export function parseDateInput(
  input: string,
  ref?: Date,
  options: ParseDateOptions = {},
): ParsedDate | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const now = ref ?? new Date();
  const nowParts = getCalendarDate(now, options.timeZone);

  // Try ISO date first: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, day] = trimmed.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1, day, 12));
    if (!isNaN(d.getTime())) return { date: trimmed, label: formatLabelUtc(d) };
  }

  // Split into tokens, separating time-like tokens
  const tokens = trimmed
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (tokens.length === 0) return null;

  // ── Single word: relative or month-only ──

  // Check "last X" / "next X" patterns
  if (tokens.length >= 2 && (tokens[0] === "last" || tokens[0] === "next")) {
    const relResult = parseRelativeDirection(tokens, nowParts);
    if (relResult) return relResult;
  }

  // ── Single token: "now", "today", "yesterday", "tomorrow" ──
  const relSingle = parseRelativeSingle(tokens, nowParts);
  if (relSingle) return relSingle;

  // ── Month + day [+ year] [+ time] pattern ──
  // "dec 3", "december 3", "decem 3", "dec 3 2025", "dec 3 7pm"
  const monthDayResult = parseMonthDay(tokens, nowParts);
  if (monthDayResult) return monthDayResult;

  // ── "day month" pattern (e.g. "3 dec", "15 january") ──
  if (tokens.length >= 2) {
    const dayMonthResult = parseDayMonth(tokens, nowParts);
    if (dayMonthResult) return dayMonthResult;
  }

  // ── MM/DD or MM/DD/YYYY ──
  const slashResult = parseSlashDate(trimmed, nowParts);
  if (slashResult) return slashResult;

  // ── Weekday-only: "friday", "monday" → next occurrence ──
  return parseWeekdayOnly(tokens, nowParts);
}

/**
 * Handle a single relative keyword ("now"/"today"/"yesterday"/"tomorrow")
 * optionally followed by a time token. Returns null when tokens[0] is not a
 * relative keyword (or there are too many tokens).
 */
function parseRelativeSingle(tokens: string[], nowParts: CalendarDateParts): ParsedDate | null {
  const offset = matchRelativeOffset(tokens[0]);
  if (offset === null || tokens.length > 2) return null;

  const d = calendarDateToUtcDate(nowParts);
  if (offset !== 0) d.setUTCDate(d.getUTCDate() + offset);
  const label = tokens[0];
  const timePart = tokens[1] ? parseTime(tokens[1]) : null;

  const result: ParsedDate = { date: utcDateToStr(d), label };
  if (timePart) result.time = toTimeStr(timePart.hours, timePart.minutes);
  return result;
}

/**
 * Handle "MM/DD" or "MM/DD/YYYY" (also "." / "-" separators). Returns null when
 * the input doesn't match or the parsed date is out of range.
 */
function parseSlashDate(trimmed: string, nowParts: CalendarDateParts): ParsedDate | null {
  const slashMatch = trimmed.match(/^(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?$/);
  if (!slashMatch) return null;

  const m = parseInt(slashMatch[1], 10) - 1;
  const d = parseInt(slashMatch[2], 10);
  let y = slashMatch[3] ? parseInt(slashMatch[3], 10) : nowParts.year;
  if (y < 100) y += 2000;
  if (m < 0 || m >= 12 || d < 1 || d > new Date(Date.UTC(y, m + 1, 0)).getUTCDate()) return null;

  const yearSuffix = y !== nowParts.year ? `, ${y}` : "";
  const label = `${MONTHS[m].slice(0, 3)} ${d}${yearSuffix}`;
  return { date: formatCalendarParts(y, m, d), label };
}

/**
 * Handle a bare weekday ("friday", "monday") → its next occurrence, optionally
 * followed by a time token. Returns null when tokens[0] is not a weekday.
 */
function parseWeekdayOnly(tokens: string[], nowParts: CalendarDateParts): ParsedDate | null {
  const wd = matchWeekday(tokens[0]);
  if (wd === null || tokens.length > 2) return null;

  const d = calendarDateToUtcDate(nowParts);
  const currentDay = d.getUTCDay();
  let diff = wd - currentDay;
  if (diff <= 0) diff += 7;
  d.setUTCDate(d.getUTCDate() + diff);
  const label = WEEKDAYS[wd];
  const timePart = tokens[1] ? parseTime(tokens[1]) : null;

  const result: ParsedDate = { date: utcDateToStr(d), label };
  if (timePart) result.time = toTimeStr(timePart.hours, timePart.minutes);
  return result;
}

// ── Format helpers ───────────────────────────────────────────────────────────

function formatLabelUtc(d: Date): string {
  return d.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function parseNormalizedUtcNoon(normalized: string): { year: number; date: Date } | null {
  const m = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const date = new Date(Date.UTC(year, month, day, 12));
  return isNaN(date.getTime()) ? null : { year, date };
}

/**
 * Normalize any date-ish string to YYYY-MM-DD.
 * Handles: "2025-07-26", "2025-07-26T00:00:00.000Z", "2025-07-26T16:30:00", etc.
 */
export function normalizeDate(dateStr: string): string {
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  // Full ISO or datetime — extract the date part
  const match = dateStr.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  // Fallback: parse with Date and extract
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return toDateStr(d);
  return dateStr;
}

/** `alwaysShowYear` keeps Today/Tomorrow/Yesterday but adds the year to every other date. */
export function formatDateDisplay(
  dateStr: string,
  options: FormatDateDisplayOptions = {},
): string {
  const normalized = normalizeDate(dateStr);
  const parsed = parseNormalizedUtcNoon(normalized);
  if (!parsed) return dateStr; // can't parse, return as-is
  const now = new Date();
  const nowParts = getCalendarDate(now, options.timeZone);
  const today = formatCalendarParts(nowParts.year, nowParts.month, nowParts.day);
  const yesterdayStr = offsetDateStr(-1, options.timeZone, now);
  const tomorrowStr = offsetDateStr(1, options.timeZone, now);

  if (normalized === today) return "Today";
  if (normalized === yesterdayStr) return "Yesterday";
  if (normalized === tomorrowStr) return "Tomorrow";

  const opts: Intl.DateTimeFormatOptions = {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  };
  if (options.alwaysShowYear || parsed.year !== nowParts.year) opts.year = "numeric";
  return parsed.date.toLocaleDateString("en-US", opts);
}

/** Full date with year for the editable input: "Apr 12, 2026" */
export function formatDateEditable(dateStr: string): string {
  const normalized = normalizeDate(dateStr);
  const parsed = parseNormalizedUtcNoon(normalized);
  if (!parsed) return dateStr;
  return parsed.date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatTimeDisplay(time: string): string {
  const [hStr, mStr] = time.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  const period = h >= 12 ? "pm" : "am";
  const displayH = h % 12 || 12;
  return m === 0 ? `${displayH}${period}` : `${displayH}:${mStr}${period}`;
}
