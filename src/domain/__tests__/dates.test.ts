import './helpers';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  eachDay,
  formatDayHeading,
  formatRange,
  formatTime12,
  isValidDateStr,
  isValidTimeStr,
  localDateStr,
  localTimeStr,
  normalizeTimeStr,
  weekdayOf,
  weekRange,
  weekSpanLabel,
} from '../index';

const MIN = 60_000;

describe('timezone guard', () => {
  it('runs under Australia/Sydney (AEDT +11 in Jan, AEST +10 in Jul)', () => {
    expect(new Date(2026, 0, 15, 12).getTimezoneOffset()).toBe(-660);
    expect(new Date(2026, 6, 15, 12).getTimezoneOffset()).toBe(-600);
  });
});

describe('localDateStr / localTimeStr', () => {
  it('formats local wall clock with zero padding', () => {
    const d = new Date(2026, 0, 5, 7, 3);
    expect(localDateStr(d)).toBe('2026-01-05');
    expect(localTimeStr(d)).toBe('07:03');
  });

  it('uses local (Sydney) date, not UTC date', () => {
    // 2026-03-14T14:30Z is 01:30 on 15 Mar in Sydney (AEDT)
    const d = new Date(Date.UTC(2026, 2, 14, 14, 30));
    expect(localDateStr(d)).toBe('2026-03-15');
    expect(localTimeStr(d)).toBe('01:30');
  });

  it('handles the AEST -> AEDT spring-forward gap (4 Oct 2026, 02:00 -> 03:00)', () => {
    const before = new Date(Date.UTC(2026, 9, 3, 15, 59)); // 01:59 AEST
    const after = new Date(before.getTime() + MIN); // 03:00 AEDT
    expect(localDateStr(before)).toBe('2026-10-04');
    expect(localTimeStr(before)).toBe('01:59');
    expect(localTimeStr(after)).toBe('03:00');
    expect(localDateStr(after)).toBe('2026-10-04');
  });

  it('handles the AEDT -> AEST fall-back overlap (5 Apr 2026, 03:00 -> 02:00)', () => {
    const before = new Date(Date.UTC(2026, 3, 4, 15, 59)); // 02:59 AEDT
    const after = new Date(before.getTime() + MIN); // 02:00 AEST
    expect(localTimeStr(before)).toBe('02:59');
    expect(localTimeStr(after)).toBe('02:00');
    expect(localDateStr(after)).toBe('2026-04-05');
  });

  it('midnight just after a DST change still lands on the right day', () => {
    expect(localDateStr(new Date(2026, 9, 4, 23, 59))).toBe('2026-10-04');
    expect(localDateStr(new Date(new Date(2026, 9, 4, 23, 59).getTime() + MIN))).toBe('2026-10-05');
    expect(localDateStr(new Date(2026, 3, 5, 23, 59))).toBe('2026-04-05');
    expect(localDateStr(new Date(new Date(2026, 3, 5, 23, 59).getTime() + MIN))).toBe('2026-04-06');
  });

  it('defaults to now', () => {
    expect(localDateStr()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(localTimeStr()).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-10-30', 1, '2026-10-31'],
    ['2026-10-31', 1, '2026-11-01'],
    ['2026-11-01', -1, '2026-10-31'],
    ['2025-12-31', 1, '2026-01-01'],
    ['2026-01-01', -1, '2025-12-31'],
    ['2024-02-28', 1, '2024-02-29'],
    ['2024-02-29', 1, '2024-03-01'],
    ['2024-03-01', -1, '2024-02-29'],
    ['2025-02-28', 1, '2025-03-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['1900-02-28', 1, '1900-03-01'],
    ['2000-02-28', 1, '2000-02-29'],
    ['2024-02-29', 365, '2025-02-28'],
    ['2024-02-29', 366, '2025-03-01'],
    ['2026-10-24', 0, '2026-10-24'],
    ['2026-10-24', -7, '2026-10-17'],
    ['2026-01-31', 28, '2026-02-28'],
  ])('%s %+d -> %s', (d, n, out) => {
    expect(addDays(d, n)).toBe(out);
  });

  it('is exact across both Sydney DST transitions (no 23h/25h drift)', () => {
    expect(addDays('2026-10-03', 1)).toBe('2026-10-04');
    expect(addDays('2026-10-04', 1)).toBe('2026-10-05');
    expect(addDays('2026-04-04', 1)).toBe('2026-04-05');
    expect(addDays('2026-04-05', 1)).toBe('2026-04-06');
    let d = '2026-01-01';
    for (let i = 0; i < 365; i++) d = addDays(d, 1);
    expect(d).toBe('2027-01-01');
  });

  it('throws on malformed input', () => {
    expect(() => addDays('2026-1-1', 1)).toThrow(/Invalid date/);
  });
});

describe('weekdayOf / daysBetween / eachDay', () => {
  it('knows weekdays (0=Sun)', () => {
    expect(weekdayOf('2026-10-24')).toBe(6); // Sat
    expect(weekdayOf('2026-10-30')).toBe(5); // Fri
    expect(weekdayOf('2026-11-16')).toBe(1); // Mon
    expect(weekdayOf('2024-02-29')).toBe(4); // Thu
    expect(weekdayOf('2000-01-01')).toBe(6); // Sat
    expect(weekdayOf('2026-10-04')).toBe(0); // DST Sunday
  });

  it('counts days and enumerates inclusive spans', () => {
    expect(daysBetween('2024-02-01', '2024-03-01')).toBe(29);
    expect(daysBetween('2026-03-01', '2026-02-01')).toBe(-28);
    expect(eachDay('2024-02-27', '2024-03-02')).toEqual(['2024-02-27', '2024-02-28', '2024-02-29', '2024-03-01', '2024-03-02']);
    expect(eachDay('2026-01-02', '2026-01-01')).toEqual([]);
  });
});

describe('weekRange', () => {
  it('default Saturday week Sat..Fri', () => {
    expect(weekRange('2026-10-24', 6)).toEqual({ start: '2026-10-24', end: '2026-10-30' });
    expect(weekRange('2026-10-30', 6)).toEqual({ start: '2026-10-24', end: '2026-10-30' });
    expect(weekRange('2026-10-31', 6)).toEqual({ start: '2026-10-31', end: '2026-11-06' });
  });

  it('crosses month, year and leap-day boundaries', () => {
    expect(weekRange('2026-01-01', 6)).toEqual({ start: '2025-12-27', end: '2026-01-02' });
    expect(weekRange('2024-02-29', 1)).toEqual({ start: '2024-02-26', end: '2024-03-03' });
    expect(weekRange('2024-03-01', 6)).toEqual({ start: '2024-02-24', end: '2024-03-01' });
    expect(weekRange('2025-03-01', 6)).toEqual({ start: '2025-03-01', end: '2025-03-07' });
  });

  it('Sydney DST-switch weeks are still exactly 7 days', () => {
    for (let ws = 0; ws < 7; ws++) {
      for (const ref of ['2026-10-04', '2026-04-05', '2025-10-05', '2025-04-06']) {
        const r = weekRange(ref, ws);
        expect(eachDay(r.start, r.end)).toHaveLength(7);
        expect(weekdayOf(r.start)).toBe(ws);
        expect(r.start <= ref && ref <= r.end).toBe(true);
      }
    }
  });

  it('falls back to Saturday for an invalid week start', () => {
    expect(weekRange('2026-10-26', 9)).toEqual({ start: '2026-10-24', end: '2026-10-30' });
    expect(weekRange('2026-10-26', Number.NaN)).toEqual({ start: '2026-10-24', end: '2026-10-30' });
  });

  describe('Fri 23:59 -> Sat 00:00 rollover for every weekStartDay', () => {
    for (let ws = 0; ws < 7; ws++) {
      it(`weekStartDay=${ws}`, () => {
        // Fri 30 Oct 2026 23:59 local, then one real minute later.
        const fri = new Date(2026, 9, 30, 23, 59);
        const sat = new Date(fri.getTime() + MIN);
        expect(localTimeStr(sat)).toBe('00:00');
        const a = weekRange(localDateStr(fri), ws);
        const b = weekRange(localDateStr(sat), ws);
        if (ws === 6) {
          expect(a).toEqual({ start: '2026-10-24', end: '2026-10-30' });
          expect(b).toEqual({ start: '2026-10-31', end: '2026-11-06' });
        } else {
          expect(b).toEqual(a);
        }
      });
    }
  });

  it('rolls over exactly at local midnight on the week-start day, for every weekStartDay, 2025-2027 (incl. DST weeks)', () => {
    let checked = 0;
    for (let ws = 0; ws < 7; ws++) {
      let start = weekRange('2025-01-01', ws).start;
      while (start < '2028-01-01') {
        const lastDay = addDays(start, -1);
        const [y, m, d] = lastDay.split('-').map(Number);
        const t2359 = new Date(y, m - 1, d, 23, 59);
        const t0000 = new Date(t2359.getTime() + MIN);
        expect(localDateStr(t2359)).toBe(lastDay);
        expect(localDateStr(t0000)).toBe(start);
        expect(localTimeStr(t0000)).toBe('00:00');
        expect(weekRange(localDateStr(t2359), ws).end).toBe(lastDay);
        expect(weekRange(localDateStr(t0000), ws).start).toBe(start);
        start = addDays(start, 7);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(7 * 150);
  });
});

describe('formatting', () => {
  it('formatRange uses short weekday, day, month and an en dash', () => {
    expect(formatRange('2026-10-24', '2026-10-30')).toBe('Sat 24 Oct – Fri 30 Oct');
    expect(formatRange('2025-12-27', '2026-01-02')).toBe('Sat 27 Dec – Fri 2 Jan');
  });

  it('formatDayHeading: Today / Yesterday / "Thu 22 Oct" (+year when not this year)', () => {
    expect(formatDayHeading('2026-10-24', '2026-10-24')).toBe('Today');
    expect(formatDayHeading('2026-10-23', '2026-10-24')).toBe('Yesterday');
    expect(formatDayHeading('2026-10-22', '2026-10-24')).toBe('Thu 22 Oct');
    expect(formatDayHeading('2026-02-28', '2026-03-01')).toBe('Yesterday');
    expect(formatDayHeading('2025-12-31', '2026-01-01')).toBe('Yesterday');
    expect(formatDayHeading('2024-02-29', '2024-03-01')).toBe('Yesterday');
    expect(formatDayHeading('2025-12-30', '2026-01-01')).toBe('Tue 30 Dec 2025');
    expect(formatDayHeading('2026-10-25', '2026-10-24')).toBe('Sun 25 Oct');
  });

  it.each([
    ['00:00', '12:00 AM'],
    ['00:05', '12:05 AM'],
    ['09:07', '9:07 AM'],
    ['11:59', '11:59 AM'],
    ['12:00', '12:00 PM'],
    ['12:30', '12:30 PM'],
    ['14:35', '2:35 PM'],
    ['23:59', '11:59 PM'],
    ['7:05', '7:05 AM'],
    ['14:35:59', '2:35 PM'],
  ])('formatTime12(%s) = %s', (t, out) => {
    expect(formatTime12(t)).toBe(out);
  });

  it('formatTime12 leaves non-times alone', () => {
    expect(formatTime12('')).toBe('');
    expect(formatTime12('25:00')).toBe('25:00');
    expect(formatTime12('soon')).toBe('soon');
  });

  it('weekSpanLabel', () => {
    expect(weekSpanLabel(6)).toBe('Sat–Fri');
    expect(weekSpanLabel(1)).toBe('Mon–Sun');
    expect(weekSpanLabel(0)).toBe('Sun–Sat');
  });
});

describe('validators', () => {
  it('isValidDateStr rejects impossible dates', () => {
    expect(isValidDateStr('2024-02-29')).toBe(true);
    expect(isValidDateStr('2025-02-29')).toBe(false);
    expect(isValidDateStr('2026-04-31')).toBe(false);
    expect(isValidDateStr('2026-13-01')).toBe(false);
    expect(isValidDateStr('2026-1-01')).toBe(false);
    expect(isValidDateStr(20261024)).toBe(false);
  });

  it('time validators', () => {
    expect(isValidTimeStr('23:59')).toBe(true);
    expect(isValidTimeStr('24:00')).toBe(false);
    expect(isValidTimeStr('9:00')).toBe(false);
    expect(normalizeTimeStr('9:00')).toBe('09:00');
    expect(normalizeTimeStr(' 14:35:10 ')).toBe('14:35');
    expect(normalizeTimeStr('12:60')).toBeNull();
    expect(normalizeTimeStr(undefined)).toBeNull();
  });
});
