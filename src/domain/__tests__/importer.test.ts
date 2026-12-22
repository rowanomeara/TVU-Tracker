import { deepFreeze, mk } from './helpers';
import { describe, expect, it } from 'vitest';
import { applyImport, emptyData, exportJSON, parseImport, type AppData } from '../index';

const NOW = new Date(2026, 10, 16, 9, 30); // Mon 16 Nov 2026 09:30 Sydney

/** Shaped exactly like the old Gemini app's exportToJSON(). */
function v1Export() {
  return {
    appName: 'Rowan Connecting Tracker',
    version: 1,
    exportedAt: '2026-10-30T10:00:00.000Z',
    totalConnections: 6,
    connections: [
      { id: 'conn_1', name: '  Finn  ', stage: 'dtm', socials: true, platform: 'In Person', notes: ' robotics ', date: '2026-10-30', time: '14:35', createdAt: '2026-10-30T03:35:00.000Z', updatedAt: '2026-10-30T03:35:00.000Z' },
      { id: 'conn_2', name: 'Noah', stage: 'connected', socials: true, platform: 'LinkedIn', notes: '', date: '2026-10-29', time: '16:40', createdAt: '2026-10-29T05:40:00.000Z', updatedAt: '2026-10-29T05:40:00.000Z' },
      { id: 'conn_3', name: 'Sarah', stage: 'olb', socials: false, platform: 'In Person', notes: 'train', date: '2026-10-29', time: '09:20', createdAt: '2026-10-28T22:20:00.000Z', updatedAt: '2026-10-28T22:20:00.000Z' },
      { id: 'conn_4', name: 'Kai', stage: 'masawa', socials: true, platform: 'Other', notes: '', date: '2026-10-28', time: '10:00', createdAt: '2026-10-27T23:00:00.000Z', updatedAt: '2026-10-27T23:00:00.000Z' },
      { id: 'conn_5', name: 'Mia', stage: 'connected', socials: true, connectionType: 'social', platform: 'LinkedIn', notes: '', date: '2026-10-28', time: '11:00', createdAt: '2026-10-28T00:00:00.000Z', updatedAt: '2026-10-28T00:00:00.000Z' },
      { id: 'conn_6', name: 'Theo', stage: 'connected', socials: true, platform: 'TikTok', notes: '', date: '2026-10-27', time: '12:00', createdAt: '2026-10-27T01:00:00.000Z', updatedAt: '2026-10-27T01:00:00.000Z' },
    ],
    customPlatforms: ['TikTok', 'Uni Club', 'linkedin', ''],
  };
}

describe('parseImport: v1 migration', () => {
  const p = parseImport(JSON.stringify(v1Export(), null, 2), undefined, { now: NOW });

  it('detects v1 and adds everything', () => {
    expect(p.source).toBe('v1');
    expect(p.added).toHaveLength(6);
    expect(p.updated).toHaveLength(0);
    expect(p.skipped).toBe(0);
    expect(p.warnings).toEqual([]);
  });

  it('maps socials -> connectionType (LinkedIn/Other -> business, else social, false -> none); explicit type wins', () => {
    const byName = Object.fromEntries(p.added.map((c) => [c.name, c.connectionType]));
    expect(byName).toEqual({ Finn: 'social', Noah: 'business', Sarah: 'none', Kai: 'business', Mia: 'social', Theo: 'social' });
  });

  it('trims fields, keeps ids/dates/times/timestamps and drops the socials field', () => {
    const finn = p.added.find((c) => c.id === 'conn_1');
    expect(finn).toEqual({
      id: 'conn_1',
      name: 'Finn',
      stage: 'dtm',
      connectionType: 'social',
      platform: 'In Person',
      notes: 'robotics',
      date: '2026-10-30',
      time: '14:35',
      createdAt: '2026-10-30T03:35:00.000Z',
      updatedAt: '2026-10-30T03:35:00.000Z',
    });
    expect(Object.keys(finn as object)).not.toContain('socials');
  });

  it('collects custom platforms (file list + used platforms), minus defaults and blanks', () => {
    expect(p.customPlatforms).toEqual(['TikTok', 'Uni Club']);
  });

  it('no settings in a v1 export', () => {
    expect(p.settings).toBeUndefined();
  });

  it('end to end: merge into empty data', () => {
    const data = applyImport(emptyData(), p, 'merge');
    expect(data.connections).toHaveLength(6);
    expect(data.connections[0].id).toBe('conn_1'); // newest first
    expect(data.settings.customPlatforms).toEqual(['TikTok', 'Uni Club']);
  });
});

describe('parseImport: normalisation', () => {
  it('unknown stage -> connected with a warning; labels are understood', () => {
    const p = parseImport(JSON.stringify([
      { name: 'A', stage: 'weird', date: '2026-10-01', time: '10:00' },
      { name: 'B', stage: 'MASAWA', date: '2026-10-01', time: '10:01' },
      { name: 'C', date: '2026-10-01', time: '10:02' },
    ]), undefined, { now: NOW });
    expect(p.added.map((c) => c.stage)).toEqual(['connected', 'masawa', 'connected']);
    expect(p.warnings).toContain('1 entry had an unknown stage and was set to Connect.');
  });

  it('defaults missing date/time from createdAt in local (Sydney) time, else now', () => {
    const p = parseImport(JSON.stringify([
      { id: 'x1', name: 'FromCreated', createdAt: '2026-10-03T15:30:00.000Z' }, // 01:30 AEST 4 Oct
      { id: 'x2', name: 'FromNow' },
      { id: 'x3', name: 'BadDate', date: '2025-02-29', time: '7:05' },
      { id: 'x4', name: 'IsoDate', date: '2026-03-14T14:30:00Z', time: '25:00', createdAt: 'garbage' },
    ]), undefined, { now: NOW });
    const [a, b, c, d] = p.added;
    expect([a.date, a.time]).toEqual(['2026-10-04', '01:30']);
    expect([b.date, b.time]).toEqual(['2026-11-16', '09:30']);
    expect(b.createdAt).toBe(NOW.toISOString());
    expect(b.updatedAt).toBe(NOW.toISOString());
    expect([c.date, c.time]).toEqual(['2026-11-16', '07:05']);
    expect(d.date).toBe('2026-03-15');
    expect(d.time).toBe('09:30');
    expect(p.warnings).toContain('3 entries had no valid date; used the date they were created (or today).');
    expect(p.warnings).toContain('3 entries had no valid time; used the time they were created (or now).');
  });

  it('platform: blank -> In Person, defaults canonicalised by case', () => {
    const p = parseImport(JSON.stringify([
      { id: '1', name: 'A', platform: '  ', date: '2026-10-01', time: '10:00' },
      { id: '2', name: 'B', platform: 'linkedin', socials: true, date: '2026-10-01', time: '10:00' },
      { id: '3', name: 'C', platform: 'Uni Club ', socials: 'yes', date: '2026-10-01', time: '10:00' },
    ]), undefined, { now: NOW });
    expect(p.added.map((c) => [c.platform, c.connectionType])).toEqual([
      ['In Person', 'none'],
      ['LinkedIn', 'business'],
      ['Uni Club', 'social'],
    ]);
    expect(p.customPlatforms).toEqual(['Uni Club']);
  });

  it('skips nameless and non-object entries with warnings; numeric ids become strings', () => {
    const p = parseImport(JSON.stringify([{ name: '   ' }, { notes: 'no name' }, 42, null, 'x', { id: 7, name: 'Num', date: '2026-10-01', time: '10:00' }]), undefined, { now: NOW });
    expect(p.added.map((c) => c.id)).toEqual(['7']);
    expect(p.skipped).toBe(5);
    expect(p.warnings).toContain('2 entries had no name and were skipped.');
    expect(p.warnings).toContain('3 entries were not readable and skipped.');
  });

  it('generates unique ids when missing', () => {
    const p = parseImport(JSON.stringify([
      { name: 'A', date: '2026-10-01', time: '10:00' },
      { name: 'B', date: '2026-10-01', time: '10:00' },
    ]), undefined, { now: NOW });
    const ids = p.added.map((c) => c.id);
    expect(ids.every((id) => typeof id === 'string' && id.length > 3)).toBe(true);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('parseImport: input shapes and errors', () => {
  const one = { id: 'a', name: 'A', stage: 'olb', date: '2026-10-01', time: '10:00' };

  it('bare array', () => {
    const p = parseImport(JSON.stringify([one]));
    expect(p.source).toBe('array');
    expect(p.added[0]).toMatchObject({ id: 'a', name: 'A', stage: 'olb', connectionType: 'none' });
  });

  it('old app raw localStorage blob (no version) incl. weekStartDay', () => {
    const p = parseImport(JSON.stringify({ connections: [one], customPlatforms: ['Uni'], settings: { weekStartDay: 1 } }));
    expect(p.source).toBe('legacy-storage');
    expect(p.settings).toEqual({ weekStartDay: 1 });
    expect(p.customPlatforms).toEqual(['Uni']);
  });

  it('strips a UTF-8 BOM and surrounding whitespace', () => {
    const p = parseImport('﻿\n  ' + JSON.stringify({ appName: 'x', version: 1, connections: [one] }) + '\n\n');
    expect(p.added).toHaveLength(1);
  });

  it('newer version imports with a warning', () => {
    const p = parseImport(JSON.stringify({ version: 3, connections: [one] }));
    expect(p.added).toHaveLength(1);
    expect(p.warnings[0]).toMatch(/newer version/);
  });

  it('empty connections list is valid with a warning', () => {
    const p = parseImport(JSON.stringify({ version: 2, connections: [], settings: {} }));
    expect(p.added).toEqual([]);
    expect(p.warnings).toEqual(['The file contains no connections.']);
  });

  it.each([
    ['', /The file is empty/],
    ['   \n ', /The file is empty/],
    ['﻿', /The file is empty/],
    ['{"connections": [', /not valid JSON, so nothing was imported/],
    ['hello', /not valid JSON/],
    ['"Date","Time","Name"\r\n"2026-10-01"', /looks like a CSV export/],
    ['Date,Time,Name\r\n2026-10-01', /looks like a CSV export/],
    ['null', /No connections found/],
    ['42', /No connections found/],
    ['"text"', /No connections found/],
    ['{"foo": 1}', /No connections found/],
    ['{"connections": {"a": 1}}', /No connections found/],
  ])('rejects %j with a human message', (text, re) => {
    expect(() => parseImport(text)).toThrow(re);
  });

  it('rejects non-string input', () => {
    expect(() => parseImport(undefined as unknown as string)).toThrow(/no text/);
  });
});

describe('dedupe', () => {
  it('within the file: by id (newest updatedAt wins) and by (name,date,time) when ids are missing', () => {
    const p = parseImport(JSON.stringify([
      { id: 'a', name: 'A', notes: 'old', date: '2026-10-01', time: '10:00', updatedAt: '2026-10-01T00:00:00Z' },
      { id: 'a', name: 'A', notes: 'new', date: '2026-10-01', time: '10:00', updatedAt: '2026-10-02T00:00:00Z' },
      { id: 'a', name: 'A', notes: 'older', date: '2026-10-01', time: '10:00', updatedAt: '2026-09-01T00:00:00Z' },
      { name: 'Sam', date: '2026-10-01', time: '11:00' },
      { name: ' sam ', date: '2026-10-01', time: '11:00', notes: 'dupe' },
      { name: 'Sam', date: '2026-10-01', time: '11:01' },
      { name: 'A', date: '2026-10-01', time: '10:00' }, // no id, same key as id'd record
      { id: 'b', name: 'A', date: '2026-10-01', time: '10:00' }, // different id, same key: distinct record
    ]), undefined, { now: NOW });
    expect(p.added.map((c) => c.name + ':' + c.notes + ':' + c.time)).toEqual(['A:new:10:00', 'Sam::11:00', 'Sam::11:01', 'A::10:00']);
    expect(p.added.map((c) => c.id).slice(0, 1)).toEqual(['a']);
    expect(p.added[3].id).toBe('b');
    expect(p.skipped).toBe(4);
    expect(p.warnings).toContain('4 duplicates in the file were skipped.');
  });

  it('against existing data: id match -> updated, identical -> skipped, key match without id -> updated in place', () => {
    const existing = [
      mk({ id: 'e1', name: 'Finn', stage: 'olb', date: '2026-10-01', time: '10:00', createdAt: '2026-10-01T00:00:00.000Z' }),
      mk({ id: 'e2', name: 'Noah', date: '2026-10-02', time: '11:00' }),
      mk({ id: 'e3', name: 'Mia', date: '2026-10-03', time: '12:00', createdAt: '2026-10-03T01:00:00.000Z' }),
    ];
    const text = JSON.stringify([
      { ...existing[0], stage: 'dtm', updatedAt: '2026-10-05T00:00:00.000Z' },
      { ...existing[1] },
      { name: 'mia', date: '2026-10-03', time: '12:00', notes: 'follow up' },
      { name: 'Mia', date: '2026-10-03', time: '12:00', notes: 'follow up' }, // in-file dupe
      { id: 'n1', name: 'New', date: '2026-10-04', time: '09:00' },
    ]);
    const p = parseImport(text, { ...emptyData(), connections: existing }, { now: NOW });
    expect(p.added.map((c) => c.id)).toEqual(['n1']);
    expect(p.updated.map((c) => c.id)).toEqual(['e1', 'e3']);
    expect(p.updated[0].stage).toBe('dtm');
    expect(p.updated[1]).toMatchObject({ id: 'e3', name: 'mia', notes: 'follow up', createdAt: '2026-10-03T01:00:00.000Z' });
    expect(p.skipped).toBe(2); // Noah unchanged + in-file Mia duplicate
    expect(p.warnings).toContain('1 entry already exists unchanged and will be skipped.');
  });
});

describe('applyImport', () => {
  function base(): AppData {
    const d = emptyData();
    d.connections = [
      mk({ id: 'e1', name: 'Finn', stage: 'olb', date: '2026-10-01', time: '10:00' }),
      mk({ id: 'e2', name: 'Noah', date: '2026-10-02', time: '11:00' }),
    ];
    d.settings.weekStartDay = 1;
    d.settings.goals = { conversations: 10, masawa: 2, business: 1 };
    d.settings.accent = { preset: 'lilac' };
    d.settings.customPlatforms = ['Gym'];
    return deepFreeze(d);
  }
  const file = JSON.stringify({
    version: 2,
    connections: [
      { id: 'e1', name: 'Finn', stage: 'dtm', connectionType: 'social', platform: 'In Person', notes: '', date: '2026-10-01', time: '10:00' },
      { id: 'n1', name: 'New', stage: 'connected', connectionType: 'none', platform: 'Uni Club', notes: '', date: '2026-10-05', time: '09:00' },
    ],
    settings: { weekStartDay: 3, goals: { conversations: 30, masawa: 6, business: 4 }, accent: { preset: 'sky' }, theme: 'light', customPlatforms: ['Uni Club'] },
  });

  it('merge: upserts, keeps current settings, unions custom platforms, never mutates', () => {
    const data = base();
    const p = parseImport(file, data, { now: NOW });
    expect(p.added.map((c) => c.id)).toEqual(['n1']);
    expect(p.updated.map((c) => c.id)).toEqual(['e1']);
    const out = applyImport(data, p, 'merge');
    expect(out.connections.map((c) => c.id)).toEqual(['n1', 'e2', 'e1']);
    expect(out.connections.find((c) => c.id === 'e1')?.stage).toBe('dtm');
    expect(out.settings).toEqual({ weekStartDay: 1, goals: { conversations: 10, masawa: 2, business: 1 }, accent: { preset: 'lilac' }, theme: 'dark', customPlatforms: ['Gym', 'Uni Club'] });
    expect(data.connections).toHaveLength(2);
    expect(data.connections[0].stage).toBe('olb');
  });

  it('replace: connections become exactly the file; file settings applied', () => {
    const data = base();
    const out = applyImport(data, parseImport(file, data, { now: NOW }), 'replace');
    expect(out.connections.map((c) => c.id)).toEqual(['n1', 'e1']);
    expect(out.settings).toEqual({ weekStartDay: 3, goals: { conversations: 30, masawa: 6, business: 4 }, accent: { preset: 'sky' }, theme: 'light', customPlatforms: ['Uni Club'] });
  });

  it('replace with a v1 file keeps current preferences (file has none)', () => {
    const out = applyImport(base(), parseImport(JSON.stringify(v1Export()), undefined, { now: NOW }), 'replace');
    expect(out.connections).toHaveLength(6);
    expect(out.settings.weekStartDay).toBe(1);
    expect(out.settings.accent).toEqual({ preset: 'lilac' });
    expect(out.settings.customPlatforms).toEqual(['TikTok', 'Uni Club']);
  });

  it('merge without an existing-data preview still dedupes by id and by (name,date,time)', () => {
    const data = base();
    const p = parseImport(JSON.stringify([
      { id: 'e2', name: 'Noah', notes: 'updated', date: '2026-10-02', time: '11:00' },
      { name: 'Finn', notes: 'no id', date: '2026-10-01', time: '10:00' },
    ]), undefined, { now: NOW });
    expect(p.added).toHaveLength(2);
    const out = applyImport(data, p, 'merge');
    expect(out.connections).toHaveLength(2);
    expect(out.connections.find((c) => c.id === 'e2')?.notes).toBe('updated');
    expect(out.connections.find((c) => c.id === 'e1')?.notes).toBe('no id');
  });

  it('re-importing your own backup is a no-op', () => {
    const data = base();
    const p = parseImport(exportJSON(data), data);
    expect(p.added).toEqual([]);
    expect(p.updated).toEqual([]);
    expect(p.skipped).toBe(2);
    expect(applyImport(data, p, 'merge').connections).toEqual([data.connections[1], data.connections[0]]);
  });
});
