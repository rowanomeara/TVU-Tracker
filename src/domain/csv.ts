import { STAGES, isStageId } from './stages';
import { sortNewestFirst } from './stats';
import type { AppData, Connection } from './types';

export const CSV_HEADERS = [
  'Date',
  'Time',
  'Name',
  'Stage',
  'Stage Title',
  'Connection Type',
  'Platform',
  'Notes',
  'ID',
  'Created At',
  'Updated At',
] as const;

/** RFC 4180 field: quoted only when it contains a comma, quote, CR or LF; quotes doubled. */
export function escapeCSVField(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * RFC 4180 CSV with CRLF record separators (no trailing CRLF, no BOM — prepend
 * '﻿' when saving if Excel needs to detect UTF-8). Rows newest first.
 */
export function toCSV(list: Connection[]): string {
  const rows = sortNewestFirst(list).map((c) => {
    const info = STAGES[isStageId(c.stage) ? c.stage : 'connected'];
    return [c.date, c.time, c.name, info.label, info.title, c.connectionType, c.platform, c.notes, c.id, c.createdAt, c.updatedAt]
      .map(escapeCSVField)
      .join(',');
  });
  return [CSV_HEADERS.join(','), ...rows].join('\r\n');
}

/** Pretty-printed backup. Shape is AppData plus `appName`/`exportedAt` metadata; parseImport reads it back. */
export function exportJSON(data: AppData, now: Date = new Date()): string {
  return JSON.stringify(
    {
      appName: 'Connection Tracker',
      version: 2,
      exportedAt: now.toISOString(),
      connections: data.connections,
      settings: data.settings,
    },
    null,
    2,
  );
}
