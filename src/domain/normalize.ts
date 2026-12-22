/** Shared record/settings normalisation used by the importer and the store. */
import { isValidDateStr, localDateStr, localTimeStr, normalizeTimeStr } from './dates';
import { DEFAULT_PLATFORMS, isConnType, parseStage } from './stages';
import type { AppData, Connection, ConnType, Settings, ThemeMode, WeekStartDay } from './types';

export const DEFAULT_ACCENT_PRESET = 'emerald';

export function defaultSettings(): Settings {
  return {
    weekStartDay: 1,
    goals: { conversations: 0, masawa: 0, business: 0 },
    accent: { preset: DEFAULT_ACCENT_PRESET },
    theme: 'dark',
    customPlatforms: [],
  };
}

export function emptyData(): AppData {
  return { version: 2, connections: [], settings: defaultSettings() };
}

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isWeekStartDay(v: unknown): v is WeekStartDay {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6;
}

export function isThemeMode(v: unknown): v is ThemeMode {
  return v === 'dark' || v === 'light';
}

function goalNum(v: unknown): number | undefined {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
  return Math.max(0, Math.min(100_000, Math.floor(n)));
}

/** Unique, trimmed, non-empty platform names, excluding defaults (case-insensitive). Order preserved. */
export function cleanPlatformList(...lists: unknown[]): string[] {
  const seen = new Set(DEFAULT_PLATFORMS.map((p) => p.toLowerCase()));
  const out: string[] = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      if (typeof p !== 'string') continue;
      const t = p.trim();
      if (!t || seen.has(t.toLowerCase())) continue;
      seen.add(t.toLowerCase());
      out.push(t);
    }
  }
  return out;
}

/** Validated subset of whatever settings-like object is given (unknown/invalid keys dropped). */
export function partialSettings(raw: unknown): Partial<Settings> {
  if (!isObj(raw)) return {};
  const out: Partial<Settings> = {};
  const ws = typeof raw.weekStartDay === 'string' ? Number(raw.weekStartDay) : raw.weekStartDay;
  if (isWeekStartDay(ws)) out.weekStartDay = ws;
  if (isObj(raw.goals)) {
    const g = defaultSettings().goals;
    let any = false;
    for (const k of ['conversations', 'masawa', 'business'] as const) {
      const n = goalNum(raw.goals[k]);
      if (n !== undefined) {
        g[k] = n;
        any = true;
      }
    }
    if (any) out.goals = g;
  }
  if (isObj(raw.accent) && typeof raw.accent.preset === 'string' && raw.accent.preset.trim()) {
    out.accent = { preset: raw.accent.preset.trim() };
    if (typeof raw.accent.custom === 'string' && raw.accent.custom.trim()) out.accent.custom = raw.accent.custom.trim();
  }
  if (isThemeMode(raw.theme)) out.theme = raw.theme;
  if (Array.isArray(raw.customPlatforms)) out.customPlatforms = cleanPlatformList(raw.customPlatforms);
  return out;
}

/** Full settings: `base` overlaid with the valid parts of `patch` (goals merged per key). */
export function mergeSettings(base: Settings, patch: unknown): Settings {
  const p = partialSettings(patch);
  const rawGoals = isObj(patch) && isObj(patch.goals) ? patch.goals : {};
  const goals = { ...base.goals };
  for (const k of ['conversations', 'masawa', 'business'] as const) {
    const n = goalNum(rawGoals[k]);
    if (n !== undefined) goals[k] = n;
  }
  return {
    weekStartDay: p.weekStartDay ?? base.weekStartDay,
    goals,
    accent: p.accent ?? { ...base.accent },
    theme: p.theme ?? base.theme,
    customPlatforms: p.customPlatforms ?? [...base.customPlatforms],
  };
}

export function normalizeSettings(raw: unknown): Settings {
  return mergeSettings(defaultSettings(), raw);
}

/** Matches default platforms case-insensitively ("linkedin" -> "LinkedIn"); empty -> "In Person". */
export function canonicalPlatform(v: unknown): string {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t) return 'In Person';
  return DEFAULT_PLATFORMS.find((p) => p.toLowerCase() === t.toLowerCase()) ?? t;
}

function truthy(v: unknown): boolean {
  if (typeof v === 'string') return ['true', 'yes', 'y', '1'].includes(v.trim().toLowerCase());
  return Boolean(v);
}

/** v1 rule: socials ? (platform contains 'linkedin' or equals 'Other' -> business, else social) : none. */
export function connTypeFromSocials(socials: unknown, platform: string): ConnType {
  if (!truthy(socials)) return 'none';
  const p = platform.trim().toLowerCase();
  return p.includes('linkedin') || p === 'other' ? 'business' : 'social';
}

function validIso(v: unknown): string | null {
  if (typeof v !== 'string' || !v.trim()) return null;
  return Number.isNaN(Date.parse(v)) ? null : v.trim();
}

export interface RecordIssues {
  unknownStage: boolean;
  defaultedDate: boolean;
  defaultedTime: boolean;
}

export interface NormalizedRecord {
  conn: Connection;
  /** false when the source record had no usable id (an id was generated). */
  hadId: boolean;
  issues: RecordIssues;
}

let idCounter = 0;
export function newId(now: Date = new Date()): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c && typeof c.randomUUID === 'function') return `c_${c.randomUUID()}`;
  idCounter = (idCounter + 1) % 1_000_000;
  return `c_${now.getTime().toString(36)}_${idCounter.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Key used to dedupe records without ids. */
export function dedupeKey(c: Pick<Connection, 'name' | 'date' | 'time'>): string {
  return `${c.name.trim().toLowerCase()}\u0000${c.date}\u0000${c.time}`;
}

/** Same user-visible content (ignores id and timestamps). */
export function sameContent(a: Connection, b: Connection): boolean {
  return (
    a.name === b.name &&
    a.stage === b.stage &&
    a.connectionType === b.connectionType &&
    a.platform === b.platform &&
    a.notes === b.notes &&
    a.date === b.date &&
    a.time === b.time
  );
}

function localDateFromIsoish(s: string): string | null {
  const t = s.trim();
  if (isValidDateStr(t)) return t;
  if (/^\d{4}-\d{2}-\d{2}T/.test(t)) {
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(t);
    if (!hasZone) return isValidDateStr(t.slice(0, 10)) ? t.slice(0, 10) : null;
    const ms = Date.parse(t);
    return Number.isNaN(ms) ? null : localDateStr(new Date(ms));
  }
  return null;
}

/**
 * Normalises one raw record (v1 or v2 shape). Returns null when it is not an object or has no name.
 * Never throws.
 */
export function normalizeRecord(raw: unknown, now: Date): NormalizedRecord | null {
  if (!isObj(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : typeof raw.name === 'number' ? String(raw.name) : '';
  if (!name) return null;

  let id = '';
  if (typeof raw.id === 'string') id = raw.id.trim();
  else if (typeof raw.id === 'number' && Number.isFinite(raw.id)) id = String(raw.id);

  const parsedStage = parseStage(raw.stage);
  const stageGiven = typeof raw.stage === 'string' ? raw.stage.trim() !== '' : raw.stage !== undefined && raw.stage !== null;
  const platform = canonicalPlatform(raw.platform);

  const ctRaw = typeof raw.connectionType === 'string' ? raw.connectionType.trim().toLowerCase() : raw.connectionType;
  const connectionType: ConnType = isConnType(ctRaw) ? ctRaw : connTypeFromSocials(raw.socials, platform);

  const notes = typeof raw.notes === 'string' ? raw.notes.trim() : '';
  const createdIso = validIso(raw.createdAt);
  const createdAt = createdIso ?? now.toISOString();
  const createdDate = createdIso ? new Date(Date.parse(createdIso)) : null;

  let date = typeof raw.date === 'string' ? localDateFromIsoish(raw.date) : null;
  const defaultedDate = !date;
  if (!date) date = localDateStr(createdDate ?? now);

  let time = normalizeTimeStr(raw.time);
  const defaultedTime = !time;
  if (!time) time = localTimeStr(createdDate ?? now);

  const updatedAt = validIso(raw.updatedAt) ?? createdAt;

  return {
    conn: {
      id,
      name,
      stage: parsedStage ?? 'connected',
      connectionType,
      platform,
      notes,
      date,
      time,
      createdAt,
      updatedAt,
    },
    hadId: id !== '',
    issues: { unknownStage: stageGiven && !parsedStage, defaultedDate, defaultedTime },
  };
}

export interface CollectResult {
  /** Unique records, ids filled in (generated when missing), in source order. */
  records: NormalizedRecord[];
  invalid: number;
  noName: number;
  duplicates: number;
  unknownStage: number;
  defaultedDate: number;
  defaultedTime: number;
}

/**
 * Normalises a list of raw records and dedupes within it: by id (the copy with the
 * newest updatedAt wins), and by (name, date, time) for records without an id.
 */
export function collectRecords(raws: unknown[], now: Date): CollectResult {
  const res: CollectResult = { records: [], invalid: 0, noName: 0, duplicates: 0, unknownStage: 0, defaultedDate: 0, defaultedTime: 0 };
  const byId = new Map<string, number>();
  const byKey = new Set<string>();
  for (const raw of raws) {
    const n = normalizeRecord(raw, now);
    if (!n) {
      if (isObj(raw)) res.noName++;
      else res.invalid++;
      continue;
    }
    const key = dedupeKey(n.conn);
    if (n.hadId) {
      const idx = byId.get(n.conn.id);
      if (idx !== undefined) {
        res.duplicates++;
        if (n.conn.updatedAt >= res.records[idx].conn.updatedAt) res.records[idx] = n;
        continue;
      }
      byId.set(n.conn.id, res.records.length);
    } else {
      if (byKey.has(key)) {
        res.duplicates++;
        continue;
      }
      let id = newId(now);
      while (byId.has(id)) id = newId(now);
      n.conn.id = id;
      byId.set(id, res.records.length);
    }
    byKey.add(key);
    res.records.push(n);
  }
  for (const r of res.records) {
    if (r.issues.unknownStage) res.unknownStage++;
    if (r.issues.defaultedDate) res.defaultedDate++;
    if (r.issues.defaultedTime) res.defaultedTime++;
  }
  return res;
}
