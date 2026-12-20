import { addDays, isValidDateStr, localDateStr, localTimeStr, normalizeTimeStr } from './dates';
import { cleanPlatformList, collectRecords, emptyData, isObj, mergeSettings, newId, normalizeRecord, normalizeSettings } from './normalize';
import { isConnType, isStageId } from './stages';
import { sortNewestFirst } from './stats';
import type { AppData, Connection, ConnectionInput, Settings, Store, StorageLike } from './types';

export const STORAGE_KEY = 'connection_tracker_v2';
export const LEGACY_STORAGE_KEY = 'connecting_tracker_data_v1';

export interface CreateStoreOptions {
  /** Clock override (tests). */
  now?: () => Date;
}

function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k, v) => {
      m.set(k, String(v));
    },
  };
}

function defaultStorage(): StorageLike {
  try {
    const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (ls) {
      ls.getItem(STORAGE_KEY); // throws when storage access is blocked
      return ls;
    }
  } catch {
    /* private mode / blocked storage: fall through to memory */
  }
  return memoryStorage();
}

function safeGet(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** Normalises any AppData-like object (current or legacy v1 storage blob). */
export function normalizeAppData(raw: unknown, now: Date = new Date()): AppData {
  if (!isObj(raw)) return emptyData();
  const col = collectRecords(Array.isArray(raw.connections) ? raw.connections : [], now);
  const settings = normalizeSettings(raw.settings);
  const connections = col.records.map((r) => r.conn);
  settings.customPlatforms = cleanPlatformList(
    settings.customPlatforms,
    raw.customPlatforms,
    connections.map((c) => c.platform),
  );
  return { version: 2, connections: sortNewestFirst(connections), settings };
}

function load(storage: StorageLike, now: Date): { data: AppData; dirty: boolean } {
  const current = safeGet(storage, STORAGE_KEY);
  if (current !== null) {
    try {
      return { data: normalizeAppData(JSON.parse(current), now), dirty: false };
    } catch {
      // Keep the unreadable blob so it is never silently lost, then start clean.
      try {
        storage.setItem(`${STORAGE_KEY}_corrupt_${now.getTime()}`, current);
      } catch {
        /* ignore */
      }
      return { data: emptyData(), dirty: true };
    }
  }
  const legacy = safeGet(storage, LEGACY_STORAGE_KEY);
  if (legacy !== null) {
    try {
      return { data: normalizeAppData(JSON.parse(legacy), now), dirty: true };
    } catch {
      /* unreadable legacy data: leave it in place untouched */
    }
  }
  return { data: emptyData(), dirty: false };
}

/**
 * App data store persisted under 'connection_tracker_v2'. On first load (no v2 key)
 * the old app's 'connecting_tracker_data_v1' is migrated (left in place, never deleted).
 * get() returns a stable reference until the next change (useSyncExternalStore-friendly).
 */
export function createStore(storage?: StorageLike, opts: CreateStoreOptions = {}): Store {
  const st = storage ?? defaultStorage();
  const now = opts.now ?? (() => new Date());
  const listeners = new Set<() => void>();
  const loaded = load(st, now());
  let data: AppData = loaded.data;

  const persist = () => {
    try {
      st.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* quota / blocked: keep working in memory */
    }
  };
  const commit = (next: AppData) => {
    data = next;
    persist();
    for (const fn of [...listeners]) fn();
  };
  if (loaded.dirty) persist();

  const withPlatform = (settings: Settings, platform: string): Settings => {
    const list = cleanPlatformList(settings.customPlatforms, [platform]);
    return list.length === settings.customPlatforms.length ? settings : { ...settings, customPlatforms: list };
  };

  const build = (raw: Record<string, unknown>, at: Date): Connection | null => {
    const n = normalizeRecord(raw, at);
    return n ? n.conn : null;
  };

  return {
    get: () => data,

    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },

    add(input: ConnectionInput) {
      const at = now();
      const iso = at.toISOString();
      const conn = build({ ...input, id: newId(at), createdAt: iso, updatedAt: iso }, at);
      if (!conn) throw new Error('A connection needs a name.');
      commit({
        ...data,
        connections: sortNewestFirst([conn, ...data.connections]),
        settings: withPlatform(data.settings, conn.platform),
      });
      return conn;
    },

    update(id, patch) {
      const idx = data.connections.findIndex((c) => c.id === id);
      if (idx < 0) return;
      const cur = data.connections[idx];
      const at = now();
      const merged: Record<string, unknown> = { ...cur, ...patch, id: cur.id, createdAt: cur.createdAt, updatedAt: at.toISOString() };
      const next = build(merged, at);
      if (!next) return; // e.g. name blanked: ignore invalid patch
      // Invalid date/time in a patch keeps the current value rather than defaulting.
      if (patch.date !== undefined && !isValidDateStr(patch.date)) next.date = cur.date;
      if (patch.time !== undefined) next.time = normalizeTimeStr(patch.time) ?? cur.time;
      if (patch.stage !== undefined && !isStageId(patch.stage)) next.stage = cur.stage;
      if (patch.connectionType !== undefined && !isConnType(patch.connectionType)) next.connectionType = cur.connectionType;
      const list = [...data.connections];
      list[idx] = next;
      commit({ ...data, connections: sortNewestFirst(list), settings: withPlatform(data.settings, next.platform) });
    },

    remove(id) {
      if (!data.connections.some((c) => c.id === id)) return;
      commit({ ...data, connections: data.connections.filter((c) => c.id !== id) });
    },

    setSettings(patch) {
      commit({ ...data, settings: mergeSettings(data.settings, patch) });
    },

    replaceAll(d) {
      commit(normalizeAppData(d, now()));
    },

    /** Clears all connections and custom platforms; keeps preferences (week start, goals, accent). */
    reset() {
      commit({ version: 2, connections: [], settings: { ...data.settings, customPlatforms: [] } });
    },

    /** Appends a handful of sample connections spread over the last few days. */
    loadSample() {
      const at = now();
      const today = localDateStr(at);
      const nowTime = localTimeStr(at);
      const samples = sampleConnections(today);
      const created: Connection[] = [];
      for (const s of samples) {
        // Never place samples in the future relative to the clock.
        const time = s.date === today && s.time > nowTime ? nowTime : s.time;
        const iso = at.toISOString();
        const c = build({ ...s, time, id: newId(at), createdAt: iso, updatedAt: iso }, at);
        if (c) created.push(c);
      }
      commit({ ...data, connections: sortNewestFirst([...created, ...data.connections]) });
    },
  };
}

export function sampleConnections(today: string): ConnectionInput[] {
  return [
    { name: 'Finn', stage: 'dtm', connectionType: 'social', platform: 'In Person', notes: 'Industrial robotics student. Passionate about 3D modelling and engineering, wants freedom from 50hr workweeks. Shared MASAWA and dropped the message to connect with mentors.', date: today, time: '14:35' },
    { name: 'Marcus Chen', stage: 'masawa', connectionType: 'social', platform: 'Instagram', notes: 'Met at the gym coffee spot. Finance degree, interested in side asset building. Shared my mentor background.', date: today, time: '11:15' },
    { name: 'Sarah Jenkins', stage: 'olb', connectionType: 'none', platform: 'In Person', notes: 'Waiting for the train. Talked about commute and uni workload. Dropped OLB about building an asset outside engineering.', date: today, time: '09:20' },
    { name: 'Noah', stage: 'connected', connectionType: 'business', platform: 'LinkedIn', notes: 'Software engineering grad. Good rapport about tech stacks; keep it warm for the next conversation.', date: addDays(today, -1), time: '16:40' },
    { name: 'Priya Nair', stage: 'masawa', connectionType: 'business', platform: 'LinkedIn', notes: 'Product designer. Curious about mentorship; follow up after her exams.', date: addDays(today, -1), time: '10:05' },
    { name: 'Liam Davies', stage: 'dtm', connectionType: 'social', platform: 'In Person', notes: 'Chatted at the campus library. Hungry for personal development. Dropped DTM to introduce to mentors.', date: addDays(today, -2), time: '13:10' },
    { name: 'Ava Thompson', stage: 'connected', connectionType: 'none', platform: 'Phone / SMS', notes: '', date: addDays(today, -3), time: '18:25' },
    { name: 'Jordan Lee', stage: 'olb', connectionType: 'social', platform: 'WhatsApp', notes: 'Friend of a friend. Into fitness and investing.', date: addDays(today, -4), time: '12:50' },
  ];
}
