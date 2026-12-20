import { eachDay, formatDayHeading } from './dates';
import { STAGE_ORDER, isConnected, isStageId, reached } from './stages';
import type { Connection, DateRange, FilterQuery, GoalProgressItem, Settings, StageId, Stats } from './types';

const zeroStages = (): Record<StageId, number> => ({ connected: 0, olb: 0, masawa: 0, dtm: 0 });

export function inRange(date: string, range?: DateRange): boolean {
  if (!range) return true;
  return date >= range.start && date <= range.end;
}

/** Newest first: date desc, then time desc, then createdAt desc. Returns a new array. */
export function sortNewestFirst(list: Connection[]): Connection[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.time !== b.time) return a.time < b.time ? 1 : -1;
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    return 0;
  });
}

const platformOf = (c: Connection): string => (c.platform || '').trim() || 'In Person';

/**
 * Stats over `list`, optionally limited to an inclusive date range.
 * perDay covers every day of the range (or, without a range, every day from the
 * earliest to the latest record), ascending.
 */
export function computeStats(list: Connection[], range?: DateRange): Stats {
  const items = range ? list.filter((c) => inRange(c.date, range)) : list;
  const stageCounts = zeroStages();
  const reachedCounts = zeroStages();
  const dayMap = new Map<string, { total: number; dtm: number }>();
  const platformMap = new Map<string, number>();
  let social = 0;
  let business = 0;

  for (const c of items) {
    const stage: StageId = isStageId(c.stage) ? c.stage : 'connected';
    stageCounts[stage]++;
    for (const s of STAGE_ORDER) if (reached(c, s)) reachedCounts[s]++;
    if (c.connectionType === 'social') social++;
    else if (c.connectionType === 'business') business++;

    const day = dayMap.get(c.date) ?? { total: 0, dtm: 0 };
    day.total++;
    if (stage === 'dtm') day.dtm++;
    dayMap.set(c.date, day);

    const p = platformOf(c);
    platformMap.set(p, (platformMap.get(p) ?? 0) + 1);
  }

  let days: string[] = [];
  if (range) {
    days = eachDay(range.start, range.end);
  } else if (dayMap.size > 0) {
    const sorted = [...dayMap.keys()].sort();
    days = eachDay(sorted[0], sorted[sorted.length - 1]);
  }
  const perDay = days.map((date) => {
    const d = dayMap.get(date);
    return { date, total: d?.total ?? 0, dtm: d?.dtm ?? 0 };
  });

  const platforms = [...platformMap.entries()]
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count || a.platform.localeCompare(b.platform));

  const conversations = items.length;
  const dtm = stageCounts.dtm;
  return {
    conversations,
    dtm,
    dtmRate: conversations ? Math.round((dtm / conversations) * 100) : 0,
    masawa: reachedCounts.masawa,
    olb: reachedCounts.olb,
    connected: reachedCounts.connected,
    connections: social + business,
    social,
    business,
    stageCounts,
    reachedCounts,
    perDay,
    platforms,
  };
}

/**
 * filter: 'all' | exact highest stage | 'connected-contact' (social or business).
 * search: case-insensitive substring over name, platform, notes (whitespace-separated
 * terms must all match). Result is sorted newest first.
 */
export function filterConnections(list: Connection[], q: FilterQuery): Connection[] {
  const terms = (q.search || '').toLowerCase().split(/\s+/).filter(Boolean);
  const out = list.filter((c) => {
    if (q.range && !inRange(c.date, q.range)) return false;
    if (q.filter === 'connected-contact') {
      if (!isConnected(c)) return false;
    } else if (q.filter !== 'all' && c.stage !== q.filter) {
      return false;
    }
    if (terms.length) {
      const hay = `${c.name}\n${c.platform}\n${c.notes}`.toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  return sortNewestFirst(out);
}

/** Groups by date, newest day first; items within a day newest first. */
export function groupByDay(list: Connection[], todayStr: string): { date: string; heading: string; items: Connection[] }[] {
  const groups: { date: string; heading: string; items: Connection[] }[] = [];
  for (const c of sortNewestFirst(list)) {
    const last = groups[groups.length - 1];
    if (last && last.date === c.date) last.items.push(c);
    else groups.push({ date: c.date, heading: formatDayHeading(c.date, todayStr), items: [c] });
  }
  return groups;
}

export const GOAL_LABELS: Record<GoalProgressItem['key'], string> = {
  conversations: 'Conversations',
  masawa: 'MASAWA',
  business: 'Business connections',
};

/** value/goal as an uncapped integer percentage; pct = 0 when goal is unset (0). */
export function goalProgress(stats: Stats, goals: Settings['goals']): GoalProgressItem[] {
  const keys: GoalProgressItem['key'][] = ['conversations', 'masawa', 'business'];
  return keys.map((key) => {
    const value = stats[key];
    const raw = Number(goals?.[key]);
    const goal = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    return { key, label: GOAL_LABELS[key], value, goal, pct: goal > 0 ? Math.round((value / goal) * 100) : 0 };
  });
}

/** cur - prev */
export function weekComparison(cur: Stats, prev: Stats): { conversations: number; dtm: number; connections: number } {
  return {
    conversations: cur.conversations - prev.conversations,
    dtm: cur.dtm - prev.dtm,
    connections: cur.connections - prev.connections,
  };
}

/** Step-to-step conversion for a funnel visual: pct of previous stage (first = 100 when > 0). */
export function funnelSteps(stats: Stats): { stage: StageId; count: number; pctOfPrev: number; pctOfTotal: number }[] {
  const total = stats.reachedCounts.connected;
  return STAGE_ORDER.map((stage, i) => {
    const count = stats.reachedCounts[stage];
    const prev = i === 0 ? total : stats.reachedCounts[STAGE_ORDER[i - 1]];
    return {
      stage,
      count,
      pctOfPrev: prev ? Math.round((count / prev) * 100) : 0,
      pctOfTotal: total ? Math.round((count / total) * 100) : 0,
    };
  });
}
