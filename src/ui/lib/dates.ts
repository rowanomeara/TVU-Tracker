import { weekdayOf } from '../../domain';

// Display-only helpers. They read the YYYY-MM-DD string directly and never
// construct a Date from it, so there is no timezone drift.
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(dateStr: string): { y: number; m: number; d: number } {
  const [y, m, d] = dateStr.split('-').map((p) => parseInt(p, 10));
  return { y, m, d };
}

export function weekdayShort(dateStr: string): string {
  return WEEKDAYS_SHORT[weekdayOf(dateStr)] ?? '';
}

export function weekdayLetter(dateStr: string): string {
  return WEEKDAY_LETTER[weekdayOf(dateStr)] ?? '';
}

export function dayOfMonth(dateStr: string): number {
  return parts(dateStr).d;
}

/** "Mon 16 Nov" */
export function shortDate(dateStr: string): string {
  const { m, d } = parts(dateStr);
  return `${weekdayShort(dateStr)} ${d} ${MONTHS[m - 1] ?? ''}`;
}

/** "16 Nov 2026" */
export function longDate(dateStr: string): string {
  const { y, m, d } = parts(dateStr);
  return `${d} ${MONTHS[m - 1] ?? ''} ${y}`;
}

export function weekdayShortByIndex(index: number): string {
  return WEEKDAYS_SHORT[((index % 7) + 7) % 7];
}
