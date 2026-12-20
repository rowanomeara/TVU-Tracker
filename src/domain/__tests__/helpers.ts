import type { Connection, StageId } from '../types';

type ProcLike = { env: Record<string, string | undefined> };
const proc = (globalThis as unknown as { process?: ProcLike }).process;
// Belt and braces: npm test / vite config already set TZ, but make the suite self-contained.
if (proc && !proc.env.TZ) proc.env.TZ = 'Australia/Sydney';

let seq = 0;
export function mk(p: Partial<Connection> = {}): Connection {
  seq++;
  return {
    id: p.id ?? `t${seq}`,
    name: p.name ?? `Person ${seq}`,
    stage: p.stage ?? 'connected',
    connectionType: p.connectionType ?? 'none',
    platform: p.platform ?? 'In Person',
    notes: p.notes ?? '',
    date: p.date ?? '2026-10-24',
    time: p.time ?? '12:00',
    createdAt: p.createdAt ?? '2026-10-24T01:00:00.000Z',
    updatedAt: p.updatedAt ?? '2026-10-24T01:00:00.000Z',
  };
}

/** Minimal RFC 4180 parser for round-trip assertions. */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let i = 0;
  let quoted = false;
  while (i < text.length) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 2;
        continue;
      }
      if (ch === '"') {
        quoted = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && field === '') {
      quoted = true;
      i++;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      i++;
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 2;
    } else if (ch === '\n' || ch === '\r') {
      throw new Error(`bare line break outside quotes at ${i}`);
    } else {
      field += ch;
      i++;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

export function memStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  const writes: [string, string][] = [];
  return {
    map,
    writes,
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => {
      writes.push([k, v]);
      map.set(k, v);
    },
  };
}

export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

/** 14 conversations: 3 Connect, 2 OLB, 4 MASAWA, 5 DTM; 6 social, 3 business. */
export function reportFixture(): Connection[] {
  const stages: StageId[] = ['connected', 'connected', 'connected', 'olb', 'olb', 'masawa', 'masawa', 'masawa', 'masawa', 'dtm', 'dtm', 'dtm', 'dtm', 'dtm'];
  const types = ['social', 'social', 'social', 'social', 'social', 'social', 'business', 'business', 'business', 'none', 'none', 'none', 'none', 'none'] as const;
  const days = ['2026-10-24', '2026-10-24', '2026-10-25', '2026-10-26', '2026-10-26', '2026-10-26', '2026-10-28', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-30', '2026-10-30', '2026-10-24', '2026-10-25'];
  const platforms = ['In Person', 'Instagram', 'In Person', 'LinkedIn', 'In Person', 'Instagram', 'LinkedIn', 'LinkedIn', 'In Person', 'In Person', 'WhatsApp', 'In Person', 'Instagram', 'In Person'];
  return stages.map((stage, i) => mk({ stage, connectionType: types[i], date: days[i], platform: platforms[i], time: `1${i % 10}:00` }));
}

