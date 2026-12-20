import { cleanPlatformList, collectRecords, dedupeKey, isObj, mergeSettings, partialSettings, sameContent } from './normalize';
import { sortNewestFirst } from './stats';
import type { AppData, Connection, ImportPreview, ImportSource, Settings } from './types';

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export interface ParseImportOptions {
  now?: Date;
}

/**
 * Parses a backup: v2 AppData export, the old app's v1 export
 * (`{appName, version:1, connections, customPlatforms}`), the old app's raw
 * localStorage blob, or a bare array of connections. BOM-safe. Never mutates.
 *
 * Pass the current data as `existing` so the preview can split records into
 * added / updated / skipped; without it every unique record is reported as added
 * (applyImport still dedupes correctly against the data it is given).
 *
 * Throws Error with a human-readable message when the text is not usable.
 */
export function parseImport(text: string, existing?: AppData | Connection[], opts: ParseImportOptions = {}): ImportPreview {
  const now = opts.now ?? new Date();
  if (typeof text !== 'string') throw new Error('Nothing to import: no text was provided.');
  const body = text.replace(/^﻿/, '').trim();
  if (!body) throw new Error('The file is empty. Choose a Connection Tracker backup (.json) file.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (e) {
    if (/^"?date"?\s*,/i.test(body)) {
      throw new Error('This looks like a CSV export. Import needs the JSON backup file instead.');
    }
    const detail = e instanceof Error && e.message ? ` (${e.message})` : '';
    throw new Error(`This file is not valid JSON, so nothing was imported${detail}. Check you picked the backup file and that it was not cut off.`);
  }

  let raws: unknown[];
  let source: ImportSource;
  const warnings: string[] = [];
  let settings: Partial<Settings> | undefined;
  let fileCustom: unknown = undefined;

  if (Array.isArray(parsed)) {
    raws = parsed;
    source = 'array';
  } else if (isObj(parsed) && Array.isArray(parsed.connections)) {
    raws = parsed.connections;
    const version = typeof parsed.version === 'string' ? Number(parsed.version) : parsed.version;
    if (version === 2) source = 'v2';
    else if (version === 1 || typeof parsed.appName === 'string') source = 'v1';
    else source = 'legacy-storage';
    if (typeof version === 'number' && version > 2) {
      source = 'v2';
      warnings.push('This backup was made by a newer version of the app. Unrecognised fields were ignored.');
    }
    const s = partialSettings(parsed.settings);
    fileCustom = s.customPlatforms;
    delete s.customPlatforms;
    if (Object.keys(s).length) settings = s;
    if (Array.isArray(parsed.customPlatforms)) fileCustom = [...((fileCustom as string[] | undefined) ?? []), ...parsed.customPlatforms];
  } else {
    throw new Error('No connections found in this file. Expected a Connection Tracker backup (an object with a "connections" list, or a list of connections).');
  }

  const col = collectRecords(raws, now);
  if (col.noName) warnings.push(`${plural(col.noName, 'entry', 'entries')} had no name and ${col.noName === 1 ? 'was' : 'were'} skipped.`);
  if (col.invalid) warnings.push(`${plural(col.invalid, 'entry', 'entries')} ${col.invalid === 1 ? 'was' : 'were'} not readable and skipped.`);
  if (col.duplicates) warnings.push(`${plural(col.duplicates, 'duplicate')} in the file ${col.duplicates === 1 ? 'was' : 'were'} skipped.`);
  if (col.unknownStage) warnings.push(`${plural(col.unknownStage, 'entry', 'entries')} had an unknown stage and ${col.unknownStage === 1 ? 'was' : 'were'} set to Connect.`);
  if (col.defaultedDate) warnings.push(`${plural(col.defaultedDate, 'entry', 'entries')} had no valid date; used the date ${col.defaultedDate === 1 ? 'it was' : 'they were'} created (or today).`);
  if (col.defaultedTime) warnings.push(`${plural(col.defaultedTime, 'entry', 'entries')} had no valid time; used the time ${col.defaultedTime === 1 ? 'it was' : 'they were'} created (or now).`);
  if (raws.length === 0) warnings.push('The file contains no connections.');

  const existingList = Array.isArray(existing) ? existing : existing?.connections ?? [];
  const exById = new Map(existingList.map((c) => [c.id, c]));
  const exByKey = new Map(existingList.map((c) => [dedupeKey(c), c]));

  const added: Connection[] = [];
  const updated: Connection[] = [];
  let skipped = col.noName + col.invalid + col.duplicates;
  let unchanged = 0;

  for (const r of col.records) {
    const c = r.conn;
    let match = exById.get(c.id);
    if (!match && !r.hadId) {
      match = exByKey.get(dedupeKey(c));
      if (match) c.id = match.id;
    }
    if (!match) {
      added.push(c);
    } else if (sameContent(match, c)) {
      unchanged++;
      skipped++;
    } else {
      if (!r.hadId || match.createdAt < c.createdAt) c.createdAt = match.createdAt;
      updated.push(c);
    }
  }
  if (unchanged) warnings.push(`${plural(unchanged, 'entry', 'entries')} already ${unchanged === 1 ? 'exists' : 'exist'} unchanged and will be skipped.`);

  const customPlatforms = cleanPlatformList(fileCustom, col.records.map((r) => r.conn.platform));

  const preview: ImportPreview = { added, updated, skipped, warnings, customPlatforms, source };
  if (settings) preview.settings = settings;
  return preview;
}

/**
 * Applies a preview. Never mutates `data`.
 * - merge: incoming records upsert by id (or by name+date+time when the id is
 *   unknown but the same entry already exists); current settings are kept;
 *   custom platforms are unioned.
 * - replace: connections become exactly the incoming records; settings from the
 *   file (if any) are applied over the current ones; custom platforms come from the file.
 */
export function applyImport(data: AppData, preview: ImportPreview, mode: 'merge' | 'replace'): AppData {
  const incoming = [...preview.added, ...preview.updated];
  if (mode === 'replace') {
    const byId = new Map<string, Connection>();
    for (const c of incoming) byId.set(c.id, { ...c });
    const base = mergeSettings(data.settings, preview.settings ?? {});
    return {
      version: 2,
      connections: sortNewestFirst([...byId.values()]),
      settings: { ...base, customPlatforms: cleanPlatformList(preview.customPlatforms) },
    };
  }

  const list = data.connections.map((c) => ({ ...c }));
  const idxById = new Map(list.map((c, i) => [c.id, i]));
  const idxByKey = new Map(list.map((c, i) => [dedupeKey(c), i]));
  for (const inc of incoming) {
    const c = { ...inc };
    let idx = idxById.get(c.id);
    if (idx === undefined) {
      idx = idxByKey.get(dedupeKey(c));
      if (idx !== undefined) {
        c.id = list[idx].id;
        c.createdAt = list[idx].createdAt;
      }
    }
    if (idx !== undefined) {
      list[idx] = c;
    } else {
      idxById.set(c.id, list.length);
      idxByKey.set(dedupeKey(c), list.length);
      list.push(c);
    }
  }
  return {
    version: 2,
    connections: sortNewestFirst(list),
    settings: {
      ...data.settings,
      goals: { ...data.settings.goals },
      accent: { ...data.settings.accent },
      customPlatforms: cleanPlatformList(data.settings.customPlatforms, preview.customPlatforms),
    },
  };
}
