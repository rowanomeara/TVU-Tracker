import { mk, reportFixture } from './helpers';
import { describe, expect, it } from 'vitest';
import {
  STAGES,
  STAGE_ORDER,
  DEFAULT_PLATFORMS,
  computeStats,
  filterConnections,
  funnelSteps,
  goalProgress,
  groupByDay,
  isConnected,
  parseStage,
  reached,
  weekComparison,
  weekRange,
  type StageId,
} from '../index';

describe('stage constants', () => {
  it('has four ordered stages with old-app copy', () => {
    expect(STAGE_ORDER).toEqual(['connected', 'olb', 'masawa', 'dtm']);
    expect(STAGE_ORDER.map((s) => STAGES[s].order)).toEqual([1, 2, 3, 4]);
    expect(STAGES.connected.label).toBe('Convo');
    expect(STAGES.olb.description).toBe('Pivoted towards business');
    expect(STAGES.masawa.title).toBe('Making Someone Aware of What’s Available');
    expect(STAGES.masawa.description).toBe('Shared mentor story');
    expect(STAGES.dtm.title).toBe('Drop The Message');
    expect(STAGES.dtm.description).toBe('Opening a door');
    expect(DEFAULT_PLATFORMS).toEqual(['In Person', 'Instagram', 'LinkedIn', 'Phone / SMS', 'WhatsApp', 'Facebook', 'Other']);
  });

  it('parseStage accepts ids, labels and aliases', () => {
    expect(parseStage('dtm')).toBe('dtm');
    expect(parseStage(' MASAWA ')).toBe('masawa');
    expect(parseStage('Connect')).toBe('connected');
    expect(parseStage('Convo')).toBe('connected');
    expect(parseStage('Casual Convo')).toBe('connected');
    expect(parseStage('one-line bridge')).toBe('olb');
    expect(parseStage('Drop the message')).toBe('dtm');
    expect(parseStage('constructor')).toBeNull();
    expect(parseStage('nope')).toBeNull();
    expect(parseStage(3)).toBeNull();
  });
});

describe('cumulative funnel', () => {
  it('reached(): dtm implies masawa implies olb implies connected', () => {
    const table: Record<StageId, StageId[]> = {
      connected: ['connected'],
      olb: ['connected', 'olb'],
      masawa: ['connected', 'olb', 'masawa'],
      dtm: ['connected', 'olb', 'masawa', 'dtm'],
    };
    for (const own of STAGE_ORDER) {
      const c = mk({ stage: own });
      for (const s of STAGE_ORDER) expect(reached(c, s)).toBe(table[own].includes(s));
    }
  });

  it('isConnected is social or business', () => {
    expect(isConnected(mk({ connectionType: 'social' }))).toBe(true);
    expect(isConnected(mk({ connectionType: 'business' }))).toBe(true);
    expect(isConnected(mk({ connectionType: 'none' }))).toBe(false);
  });
});

describe('computeStats', () => {
  const week = weekRange('2026-10-27', 6); // Sat 24 – Fri 30 Oct

  it('counts conversations, stages and connections', () => {
    const s = computeStats(reportFixture(), week);
    expect(s.conversations).toBe(14);
    expect(s.dtm).toBe(5);
    expect(s.dtmRate).toBe(36); // 5/14 = 35.7
    expect(s.stageCounts).toEqual({ connected: 3, olb: 2, masawa: 4, dtm: 5 });
    expect(s.reachedCounts).toEqual({ connected: 14, olb: 11, masawa: 9, dtm: 5 });
    expect(s.masawa).toBe(9);
    expect(s.olb).toBe(11);
    expect(s.connected).toBe(14);
    expect(s.connections).toBe(9);
    expect(s.social).toBe(6);
    expect(s.business).toBe(3);
  });

  it('perDay fills every day of the range (inclusive), ascending', () => {
    const s = computeStats(reportFixture(), week);
    expect(s.perDay.map((d) => d.date)).toEqual(['2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30']);
    expect(s.perDay.map((d) => d.total)).toEqual([3, 2, 3, 0, 2, 1, 3]);
    expect(s.perDay.map((d) => d.dtm)).toEqual([1, 1, 0, 0, 0, 0, 3]);
    expect(s.perDay.reduce((n, d) => n + d.total, 0)).toBe(14);
  });

  it('range filter is inclusive at both ends and excludes outside days', () => {
    const list = [
      mk({ date: '2026-10-23' }),
      mk({ date: '2026-10-24' }),
      mk({ date: '2026-10-30' }),
      mk({ date: '2026-10-31' }),
    ];
    const s = computeStats(list, week);
    expect(s.conversations).toBe(2);
    expect(s.perDay).toHaveLength(7);
  });

  it('perDay over a leap-day / month boundary range', () => {
    const s = computeStats([mk({ date: '2024-02-29', stage: 'dtm' })], { start: '2024-02-27', end: '2024-03-02' });
    expect(s.perDay).toEqual([
      { date: '2024-02-27', total: 0, dtm: 0 },
      { date: '2024-02-28', total: 0, dtm: 0 },
      { date: '2024-02-29', total: 1, dtm: 1 },
      { date: '2024-03-01', total: 0, dtm: 0 },
      { date: '2024-03-02', total: 0, dtm: 0 },
    ]);
  });

  it('without a range perDay spans earliest..latest record, gaps filled', () => {
    const s = computeStats([mk({ date: '2025-12-30' }), mk({ date: '2026-01-02' }), mk({ date: '2026-01-02', stage: 'dtm' })]);
    expect(s.perDay).toEqual([
      { date: '2025-12-30', total: 1, dtm: 0 },
      { date: '2025-12-31', total: 0, dtm: 0 },
      { date: '2026-01-01', total: 0, dtm: 0 },
      { date: '2026-01-02', total: 2, dtm: 1 },
    ]);
  });

  it('empty input is all zeros (no NaN), perDay still filled for a range', () => {
    const s = computeStats([], week);
    expect(s.conversations).toBe(0);
    expect(s.dtmRate).toBe(0);
    expect(s.perDay).toHaveLength(7);
    expect(s.platforms).toEqual([]);
    expect(computeStats([]).perDay).toEqual([]);
  });

  it('platform ranking: count desc then name asc', () => {
    const s = computeStats(reportFixture(), week);
    expect(s.platforms).toEqual([
      { platform: 'In Person', count: 7 },
      { platform: 'Instagram', count: 3 },
      { platform: 'LinkedIn', count: 3 },
      { platform: 'WhatsApp', count: 1 },
    ]);
  });

  it('dtmRate rounds to an integer percentage', () => {
    const list = [mk({ stage: 'dtm' }), mk(), mk()];
    expect(computeStats(list).dtmRate).toBe(33);
    expect(computeStats([mk({ stage: 'dtm' }), mk({ stage: 'dtm' }), mk()]).dtmRate).toBe(67);
  });

  it('funnelSteps gives step and total conversion', () => {
    const f = funnelSteps(computeStats(reportFixture(), week));
    expect(f.map((x) => x.count)).toEqual([14, 11, 9, 5]);
    expect(f.map((x) => x.pctOfPrev)).toEqual([100, 79, 82, 56]);
    expect(f.map((x) => x.pctOfTotal)).toEqual([100, 79, 64, 36]);
  });
});

describe('filterConnections / groupByDay', () => {
  const list = [
    mk({ id: 'a', name: 'Finn', stage: 'dtm', connectionType: 'social', platform: 'In Person', notes: 'Robotics student', date: '2026-10-30', time: '14:35' }),
    mk({ id: 'b', name: 'Marcus Chen', stage: 'masawa', connectionType: 'social', platform: 'Instagram', notes: 'gym coffee', date: '2026-10-30', time: '11:15' }),
    mk({ id: 'c', name: 'Sarah', stage: 'olb', connectionType: 'none', platform: 'In Person', notes: 'train', date: '2026-10-29', time: '09:20' }),
    mk({ id: 'd', name: 'Noah', stage: 'connected', connectionType: 'business', platform: 'LinkedIn', notes: 'tech stacks', date: '2026-10-20', time: '16:40' }),
    mk({ id: 'e', name: 'Zed', stage: 'connected', connectionType: 'none', platform: 'Other', notes: '', date: '2026-10-30', time: '18:00' }),
  ];

  it('all, newest first', () => {
    expect(filterConnections(list, { filter: 'all', search: '' }).map((c) => c.id)).toEqual(['e', 'a', 'b', 'c', 'd']);
  });

  it('stage filter matches highest stage exactly', () => {
    expect(filterConnections(list, { filter: 'dtm', search: '' }).map((c) => c.id)).toEqual(['a']);
    expect(filterConnections(list, { filter: 'connected', search: '' }).map((c) => c.id)).toEqual(['e', 'd']);
  });

  it("'connected-contact' = social or business", () => {
    expect(filterConnections(list, { filter: 'connected-contact', search: '' }).map((c) => c.id)).toEqual(['a', 'b', 'd']);
  });

  it('search is case-insensitive over name, platform, notes; all terms must match', () => {
    expect(filterConnections(list, { filter: 'all', search: 'FINN' }).map((c) => c.id)).toEqual(['a']);
    expect(filterConnections(list, { filter: 'all', search: 'instagram' }).map((c) => c.id)).toEqual(['b']);
    expect(filterConnections(list, { filter: 'all', search: 'coffee' }).map((c) => c.id)).toEqual(['b']);
    expect(filterConnections(list, { filter: 'all', search: '  in person  ' }).map((c) => c.id)).toEqual(['a', 'c']);
    expect(filterConnections(list, { filter: 'all', search: 'person train' }).map((c) => c.id)).toEqual(['c']);
    expect(filterConnections(list, { filter: 'olb', search: 'finn' })).toEqual([]);
  });

  it('range restricts inclusively', () => {
    expect(filterConnections(list, { filter: 'all', search: '', range: { start: '2026-10-24', end: '2026-10-29' } }).map((c) => c.id)).toEqual(['c']);
  });

  it('does not mutate the input', () => {
    const copy = [...list];
    filterConnections(list, { filter: 'all', search: '' });
    expect(list).toEqual(copy);
  });

  it('groupByDay: newest day first, headings relative to today', () => {
    const g = groupByDay(list, '2026-10-30');
    expect(g.map((x) => x.date)).toEqual(['2026-10-30', '2026-10-29', '2026-10-20']);
    expect(g.map((x) => x.heading)).toEqual(['Today', 'Yesterday', 'Tue 20 Oct']);
    expect(g[0].items.map((c) => c.id)).toEqual(['e', 'a', 'b']);
    expect(groupByDay([], '2026-10-30')).toEqual([]);
  });
});

describe('goalProgress / weekComparison', () => {
  const s = computeStats(reportFixture());

  it('maps stats to the three goals with uncapped integer pct', () => {
    expect(goalProgress(s, { conversations: 10, masawa: 9, business: 4 })).toEqual([
      { key: 'conversations', label: 'Conversations', value: 14, goal: 10, pct: 140 },
      { key: 'masawa', label: 'MASAWA', value: 9, goal: 9, pct: 100 },
      { key: 'business', label: 'Business connections', value: 3, goal: 4, pct: 75 },
    ]);
  });

  it('goal 0 (unset) gives pct 0; masawa counts masawa+dtm', () => {
    const g = goalProgress(s, { conversations: 0, masawa: 0, business: 0 });
    expect(g.map((x) => x.pct)).toEqual([0, 0, 0]);
    expect(g.map((x) => x.value)).toEqual([14, 9, 3]);
  });

  it('rounds and sanitises goals', () => {
    const g = goalProgress(s, { conversations: 3, masawa: -5, business: Number.NaN });
    expect(g[0].pct).toBe(467);
    expect(g[1]).toMatchObject({ goal: 0, pct: 0 });
    expect(g[2]).toMatchObject({ goal: 0, pct: 0 });
    expect(goalProgress(computeStats([]), { conversations: 20, masawa: 5, business: 5 }).map((x) => x.pct)).toEqual([0, 0, 0]);
  });

  it('weekComparison returns cur - prev deltas', () => {
    const prev = computeStats([mk({ stage: 'dtm', connectionType: 'social' }), mk()]);
    expect(weekComparison(s, prev)).toEqual({ conversations: 12, dtm: 4, connections: 8 });
    expect(weekComparison(prev, s)).toEqual({ conversations: -12, dtm: -4, connections: -8 });
  });
});
