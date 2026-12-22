import { mk, parseCSV, reportFixture } from './helpers';
import { describe, expect, it } from 'vitest';
import { CSV_HEADERS, computeStats, escapeCSVField, exportJSON, formatCandidateCopy, formatWeeklyReport, parseImport, toCSV, weekRange, emptyData } from '../index';

describe('formatWeeklyReport', () => {
  it('matches the exact spec format', () => {
    const range = weekRange('2026-10-24', 6);
    const text = formatWeeklyReport(computeStats(reportFixture(), range), range);
    expect(text).toBe(
      [
        'Weekly Connecting Report (Sat 24 Oct – Fri 30 Oct)',
        '• Conversations: 14',
        '• DTMs: 5 (36%)',
        '• Total Connections: 9 (6 Social, 3 Business)',
        '• Pipeline Breakdown: 3 Connect | 2 OLB | 4 MASAWA | 5 DTM',
      ].join('\n'),
    );
    // no emoji / astral-plane characters, LF line endings only
    expect(/[\u{1F000}-\u{1FFFF}]/u.test(text)).toBe(false);
    expect(text.includes('\r')).toBe(false);
  });

  it('handles an empty week', () => {
    const range = { start: '2025-12-27', end: '2026-01-02' };
    expect(formatWeeklyReport(computeStats([], range), range)).toBe(
      'Weekly Connecting Report (Sat 27 Dec – Fri 2 Jan)\n• Conversations: 0\n• DTMs: 0 (0%)\n• Total Connections: 0 (0 Social, 0 Business)\n• Pipeline Breakdown: 0 Connect | 0 OLB | 0 MASAWA | 0 DTM',
    );
  });
});

describe('formatCandidateCopy', () => {
  it('Name / Stage (title) / Notes', () => {
    expect(formatCandidateCopy(mk({ name: 'Finn', stage: 'dtm', notes: 'Robotics student.' }))).toBe('Name: Finn\nStage: DTM (Drop The Message)\nNotes: Robotics student.');
    expect(formatCandidateCopy(mk({ name: 'Marcus', stage: 'masawa', notes: 'a' }))).toBe('Name: Marcus\nStage: MASAWA (Making Someone Aware of Who’s Available)\nNotes: a');
    expect(formatCandidateCopy(mk({ name: 'Sam', stage: 'connected' }))).toBe('Name: Sam\nStage: Casual Convo (Casual Convo / Rapport)\nNotes: No notes');
    expect(formatCandidateCopy(mk({ name: 'Ola', stage: 'olb', notes: '   ' }))).toBe('Name: Ola\nStage: OLB (One-Line Bridge)\nNotes: No notes');
  });
});

describe('CSV', () => {
  it('escapeCSVField quotes only when needed and doubles quotes', () => {
    expect(escapeCSVField('plain')).toBe('plain');
    expect(escapeCSVField('')).toBe('');
    expect(escapeCSVField(null)).toBe('');
    expect(escapeCSVField(undefined)).toBe('');
    expect(escapeCSVField(5)).toBe('5');
    expect(escapeCSVField('a,b')).toBe('"a,b"');
    expect(escapeCSVField('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCSVField('"')).toBe('""""');
    expect(escapeCSVField('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCSVField('line1\r\nline2')).toBe('"line1\r\nline2"');
    expect(escapeCSVField('cr\ronly')).toBe('"cr\ronly"');
    expect(escapeCSVField(' padded ')).toBe(' padded ');
  });

  it('header row, CRLF records, newest first, no trailing newline', () => {
    const csv = toCSV([
      mk({ id: 'old', name: 'Old', date: '2026-10-20', time: '09:00', createdAt: 'C1', updatedAt: 'U1' }),
      mk({ id: 'new', name: 'New', stage: 'dtm', connectionType: 'business', platform: 'LinkedIn', date: '2026-10-21', time: '08:00', createdAt: 'C2', updatedAt: 'U2' }),
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Date,Time,Name,Stage,Stage Title,Connection Type,Platform,Notes,ID,Created At,Updated At');
    expect(lines[1]).toBe('2026-10-21,08:00,New,DTM,Drop The Message,business,LinkedIn,,new,C2,U2');
    expect(lines[2]).toBe('2026-10-20,09:00,Old,Casual Convo,Casual Convo / Rapport,none,In Person,,old,C1,U1');
    expect(lines).toHaveLength(3);
    expect(csv.endsWith('\r\n')).toBe(false);
    expect(csv.charCodeAt(0)).not.toBe(0xfeff);
  });

  it('empty list is just the header', () => {
    expect(toCSV([])).toBe(CSV_HEADERS.join(','));
  });

  it('round-trips nasty fields through an RFC 4180 parser', () => {
    const nasty = [
      mk({ name: 'O"Brien, Jr.', notes: 'He said "let\'s talk",\nthen left.\r\nCall back', platform: 'Phone / SMS', date: '2026-10-22' }),
      mk({ name: 'Plain', notes: 'comma, only', date: '2026-10-21' }),
      mk({ name: '=SUM(A1)', notes: '"', date: '2026-10-20' }),
    ];
    const rows = parseCSV(toCSV(nasty));
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.length === CSV_HEADERS.length)).toBe(true);
    expect(rows[1][2]).toBe('O"Brien, Jr.');
    expect(rows[1][7]).toBe('He said "let\'s talk",\nthen left.\r\nCall back');
    expect(rows[1][6]).toBe('Phone / SMS');
    expect(rows[2][7]).toBe('comma, only');
    expect(rows[3][2]).toBe('=SUM(A1)');
    expect(rows[3][7]).toBe('"');
  });

  it('stage title containing a curly apostrophe is not quoted (no special chars)', () => {
    const csv = toCSV([mk({ stage: 'masawa' })]);
    expect(csv).toContain(',MASAWA,Making Someone Aware of Who’s Available,');
  });
});

describe('exportJSON', () => {
  it('produces a v2 backup that parseImport reads back losslessly', () => {
    const data = { ...emptyData(), connections: reportFixture() };
    data.settings.weekStartDay = 1;
    data.settings.goals = { conversations: 20, masawa: 5, business: 3 };
    data.settings.customPlatforms = ['Uni Club'];
    const json = exportJSON(data, new Date(Date.UTC(2026, 9, 31)));
    const obj = JSON.parse(json);
    expect(obj).toMatchObject({ appName: 'Connection Tracker', version: 2, exportedAt: '2026-10-31T00:00:00.000Z' });
    expect(obj.connections).toHaveLength(14);
    const p = parseImport(json);
    expect(p.source).toBe('v2');
    expect(p.added).toEqual(data.connections);
    expect(p.settings).toEqual({ weekStartDay: 1, goals: { conversations: 20, masawa: 5, business: 3 }, accent: { preset: 'emerald' }, theme: 'dark' });
    expect(p.customPlatforms).toEqual(['Uni Club']);
    expect(p.warnings).toEqual([]);
  });
});
