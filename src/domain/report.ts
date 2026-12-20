import { formatRange } from './dates';
import { STAGES, isStageId } from './stages';
import type { Connection, DateRange, Stats } from './types';

export function formatWeeklyReport(stats: Stats, range: DateRange): string {
  const s = stats.stageCounts;
  return [
    `Weekly Connecting Report (${formatRange(range.start, range.end)})`,
    `• Conversations: ${stats.conversations}`,
    `• DTMs: ${stats.dtm} (${stats.dtmRate}%)`,
    `• Total Connections: ${stats.connections} (${stats.social} Social, ${stats.business} Business)`,
    `• Pipeline Breakdown: ${s.connected} Connect | ${s.olb} OLB | ${s.masawa} MASAWA | ${s.dtm} DTM`,
  ].join('\n');
}

export function formatCandidateCopy(c: Connection): string {
  const info = STAGES[isStageId(c.stage) ? c.stage : 'connected'];
  const notes = (c.notes ?? '').trim();
  return `Name: ${(c.name ?? '').trim()}\nStage: ${info.label} (${info.title})\nNotes: ${notes || 'No notes'}`;
}
