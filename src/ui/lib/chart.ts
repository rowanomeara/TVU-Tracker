import { addDays, weekdayOf, type Connection, type Stats } from '../../domain';
import type { BarDatum } from '../components/WeekBars';
import { dayOfMonth, shortDate, weekdayLetter, weekdayShortByIndex, WEEKDAYS_LONG } from './dates';

/** One bar per calendar day of the tracking week, in week order. */
export function weekBars(stats: Stats, range: { start: string; end: string }, today: string): BarDatum[] {
  const byDate = new Map(stats.perDay.map((d) => [d.date, d]));
  const out: BarDatum[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(range.start, i);
    const day = byDate.get(date);
    out.push({
      key: date,
      label: weekdayLetter(date),
      sub: String(dayOfMonth(date)),
      name: shortDate(date),
      total: day?.total ?? 0,
      dtm: day?.dtm ?? 0,
      isToday: date === today,
      isFuture: date > today,
    });
  }
  return out;
}

/** All-time totals folded onto weekdays, ordered from the configured week start. */
export function weekdayBars(connections: Connection[], weekStartDay: number, today: string): BarDatum[] {
  const totals = new Array<number>(7).fill(0);
  for (const c of connections) {
    const w = weekdayOf(c.date);
    if (w >= 0 && w < 7) totals[w] += 1;
  }
  const todayW = weekdayOf(today);
  return Array.from({ length: 7 }, (_, i) => {
    const w = (weekStartDay + i) % 7;
    return {
      key: `weekday-${w}`,
      label: weekdayShortByIndex(w)[0],
      name: WEEKDAYS_LONG[w],
      total: totals[w],
      isToday: w === todayW,
    };
  });
}
