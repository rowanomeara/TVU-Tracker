/**
 * Date helpers. Calendar dates are plain 'YYYY-MM-DD' strings and times are 'HH:MM'.
 * Calendar math uses Date.UTC only (never local-midnight Dates and never
 * `new Date('YYYY-MM-DD')`, which parses as UTC midnight and shifts a day in +TZs).
 */

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export { WEEKDAY_SHORT, WEEKDAY_LONG, MONTH_SHORT };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

const pad2 = (n: number): string => String(n).padStart(2, '0');
const pad4 = (n: number): string => String(n).padStart(4, '0');

function parseParts(dateStr: string): [number, number, number] {
  const m = DATE_RE.exec(dateStr);
  if (!m) throw new Error(`Invalid date string: "${dateStr}" (expected YYYY-MM-DD)`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function utcFromParts(y: number, m: number, d: number): Date {
  const dt = new Date(Date.UTC(2000, 0, 1));
  dt.setUTCFullYear(y, m - 1, d); // setUTCFullYear avoids the 0-99 => 1900s quirk of Date.UTC
  return dt;
}

function fromUtc(dt: Date): string {
  return `${pad4(dt.getUTCFullYear())}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/** True when the string is a real calendar date in YYYY-MM-DD form (rejects 2025-02-29). */
export function isValidDateStr(s: unknown): boolean {
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  return fromUtc(utcFromParts(y, mo, d)) === s;
}

/** True for HH:MM 24h (00:00 - 23:59). */
export function isValidTimeStr(s: unknown): boolean {
  if (typeof s !== 'string') return false;
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
}

/** Normalises 'H:MM', 'HH:MM:SS' etc. to 'HH:MM'; returns null when not a time. */
export function normalizeTimeStr(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  const m = TIME_RE.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${pad2(h)}:${pad2(min)}`;
}

/** Local calendar date of `d` (default now) as YYYY-MM-DD. */
export function localDateStr(d: Date = new Date()): string {
  return `${pad4(d.getFullYear())}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Local wall-clock time of `d` (default now) as HH:MM. */
export function localTimeStr(d: Date = new Date()): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = parseParts(dateStr);
  return fromUtc(utcFromParts(y, m, d + Math.trunc(n)));
}

/** 0 = Sunday .. 6 = Saturday */
export function weekdayOf(dateStr: string): number {
  const [y, m, d] = parseParts(dateStr);
  return utcFromParts(y, m, d).getUTCDay();
}

/** Whole days from `a` to `b` (b - a). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parseParts(a);
  const [by, bm, bd] = parseParts(b);
  return Math.round((utcFromParts(by, bm, bd).getTime() - utcFromParts(ay, am, ad).getTime()) / 86_400_000);
}

function sanitizeWeekStart(weekStartDay: number): number {
  const n = Math.trunc(Number(weekStartDay));
  return Number.isFinite(n) && n >= 0 && n <= 6 ? n : 6;
}

/** Inclusive 7-day tracking week containing `refDateStr`. Invalid weekStartDay falls back to Saturday. */
export function weekRange(refDateStr: string, weekStartDay: number): { start: string; end: string } {
  const ws = sanitizeWeekStart(weekStartDay);
  const diff = (weekdayOf(refDateStr) - ws + 7) % 7;
  const start = addDays(refDateStr, -diff);
  return { start, end: addDays(start, 6) };
}

/** Every date from start to end inclusive (empty when end < start). */
export function eachDay(start: string, end: string): string[] {
  const n = daysBetween(start, end);
  const out: string[] = [];
  for (let i = 0; i <= n; i++) out.push(addDays(start, i));
  return out;
}

/** "Sat 24 Oct" */
export function formatShortDate(dateStr: string): string {
  const [, m, d] = parseParts(dateStr);
  return `${WEEKDAY_SHORT[weekdayOf(dateStr)]} ${d} ${MONTH_SHORT[m - 1]}`;
}

/** "Sat 24 Oct – Fri 30 Oct" (en dash, spaces). */
export function formatRange(start: string, end: string): string {
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

/** "Today" / "Yesterday" / "Thu 22 Oct" (year appended when it differs from today's year). */
export function formatDayHeading(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return 'Today';
  if (dateStr === addDays(todayStr, -1)) return 'Yesterday';
  const base = formatShortDate(dateStr);
  return dateStr.slice(0, 4) === todayStr.slice(0, 4) ? base : `${base} ${Number(dateStr.slice(0, 4))}`;
}

/** "14:35" -> "2:35 PM"; returns the input unchanged if it is not a time. */
export function formatTime12(time: string): string {
  const t = normalizeTimeStr(time);
  if (!t) return time;
  const h = Number(t.slice(0, 2));
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${t.slice(3)} ${suffix}`;
}

/** "Sat–Fri" style label for a week start day. */
export function weekSpanLabel(weekStartDay: number): string {
  const ws = sanitizeWeekStart(weekStartDay);
  return `${WEEKDAY_SHORT[ws]}–${WEEKDAY_SHORT[(ws + 6) % 7]}`;
}
