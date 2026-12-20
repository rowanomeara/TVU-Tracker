import { memStorage } from './helpers';
import { describe, expect, it, vi } from 'vitest';
import { LEGACY_STORAGE_KEY, STORAGE_KEY, createStore, emptyData, localDateStr, type AppData } from '../index';

const NOW = new Date(2026, 10, 16, 9, 30); // Mon 16 Nov 2026 09:30 Sydney
const clock = () => NOW;
const input = {
  name: '  Finn ',
  stage: 'dtm' as const,
  connectionType: 'social' as const,
  platform: 'In Person',
  notes: ' notes ',
  date: '2026-11-16',
  time: '09:15',
};
const saved = (s: ReturnType<typeof memStorage>): AppData => JSON.parse(s.map.get(STORAGE_KEY) as string);

describe('createStore basics', () => {
  it('starts empty with default settings and does not write until something changes', () => {
    const s = memStorage();
    const store = createStore(s, { now: clock });
    expect(store.get()).toEqual(emptyData());
    expect(store.get().settings).toEqual({ weekStartDay: 6, goals: { conversations: 0, masawa: 0, business: 0 }, accent: { preset: 'emerald' }, customPlatforms: [] });
    expect(s.writes).toEqual([]);
  });

  it('add(): normalises, assigns id + timestamps, persists, returns the record', () => {
    const s = memStorage();
    const store = createStore(s, { now: clock });
    const c = store.add(input);
    expect(c).toMatchObject({ name: 'Finn', notes: 'notes', stage: 'dtm', connectionType: 'social', date: '2026-11-16', time: '09:15' });
    expect(c.id).toMatch(/^c_/);
    expect(c.createdAt).toBe(NOW.toISOString());
    expect(c.updatedAt).toBe(NOW.toISOString());
    expect(store.get().connections).toEqual([c]);
    expect(saved(s).connections).toEqual([c]);
    expect(saved(s).version).toBe(2);
  });

  it('add() defaults blank date/time to the clock and rejects a blank name', () => {
    const store = createStore(memStorage(), { now: clock });
    const c = store.add({ ...input, date: '', time: '' });
    expect([c.date, c.time]).toEqual([localDateStr(NOW), '09:30']);
    expect(() => store.add({ ...input, name: '   ' })).toThrow(/name/);
  });

  it('add() registers a new custom platform once', () => {
    const store = createStore(memStorage(), { now: clock });
    store.add({ ...input, platform: 'Uni Club' });
    store.add({ ...input, platform: 'uni club' });
    store.add({ ...input, platform: 'linkedin' });
    expect(store.get().settings.customPlatforms).toEqual(['Uni Club']);
    expect(store.get().connections[0].platform).toBe('LinkedIn');
  });

  it('keeps connections newest first', () => {
    const store = createStore(memStorage(), { now: clock });
    store.add({ ...input, name: 'B', date: '2026-11-15', time: '10:00' });
    store.add({ ...input, name: 'C', date: '2026-11-16', time: '08:00' });
    store.add({ ...input, name: 'A', date: '2026-11-14', time: '23:00' });
    expect(store.get().connections.map((c) => c.name)).toEqual(['C', 'B', 'A']);
  });

  it('get() is referentially stable until a change', () => {
    const store = createStore(memStorage(), { now: clock });
    const a = store.get();
    expect(store.get()).toBe(a);
    store.add(input);
    const b = store.get();
    expect(b).not.toBe(a);
    expect(store.get()).toBe(b);
    expect(a.connections).toHaveLength(0); // old snapshot untouched
  });
});

describe('update / remove', () => {
  it('update() patches, bumps updatedAt, keeps id/createdAt, persists', () => {
    let t = NOW;
    const s = memStorage();
    const store = createStore(s, { now: () => t });
    const c = store.add(input);
    t = new Date(NOW.getTime() + 60_000);
    store.update(c.id, { stage: 'masawa', notes: 'x', id: 'hacked', createdAt: 'nope' });
    const u = store.get().connections[0];
    expect(u).toMatchObject({ id: c.id, stage: 'masawa', notes: 'x', createdAt: c.createdAt, updatedAt: t.toISOString() });
    expect(saved(s).connections[0].stage).toBe('masawa');
  });

  it('update() ignores invalid values (blank name, bad date/time, bad stage)', () => {
    const store = createStore(memStorage(), { now: clock });
    const c = store.add(input);
    store.update(c.id, { name: '  ' });
    expect(store.get().connections[0].name).toBe('Finn');
    store.update(c.id, { date: '2026-02-30', time: '99:99' });
    expect(store.get().connections[0]).toMatchObject({ date: '2026-11-16', time: '09:15' });
    store.update(c.id, { time: '7:05', stage: 'bogus' as never, connectionType: 'x' as never });
    expect(store.get().connections[0]).toMatchObject({ time: '07:05', stage: 'dtm', connectionType: 'social' });
    store.update(c.id, { stage: 'MASAWA' as never });
    expect(store.get().connections[0].stage).toBe('dtm');
    store.update(c.id, { stage: 'olb', connectionType: 'business' });
    expect(store.get().connections[0]).toMatchObject({ stage: 'olb', connectionType: 'business' });
  });

  it('update()/remove() of an unknown id is a no-op without notifying', () => {
    const store = createStore(memStorage(), { now: clock });
    store.add(input);
    const fn = vi.fn();
    store.subscribe(fn);
    const before = store.get();
    store.update('missing', { name: 'x' });
    store.remove('missing');
    expect(store.get()).toBe(before);
    expect(fn).not.toHaveBeenCalled();
  });

  it('remove() deletes and persists', () => {
    const s = memStorage();
    const store = createStore(s, { now: clock });
    const a = store.add(input);
    const b = store.add({ ...input, name: 'B' });
    store.remove(a.id);
    expect(store.get().connections.map((c) => c.id)).toEqual([b.id]);
    expect(saved(s).connections.map((c) => c.id)).toEqual([b.id]);
  });
});

describe('settings / replaceAll / reset / sample', () => {
  it('setSettings() merges goals per key and validates', () => {
    const s = memStorage();
    const store = createStore(s, { now: clock });
    store.setSettings({ goals: { conversations: 20 } as never });
    store.setSettings({ goals: { masawa: 5 } as never, weekStartDay: 1 });
    store.setSettings({ weekStartDay: 9 as never, accent: { preset: 'custom', custom: '#ff8800' } });
    expect(store.get().settings).toEqual({ weekStartDay: 1, goals: { conversations: 20, masawa: 5, business: 0 }, accent: { preset: 'custom', custom: '#ff8800' }, customPlatforms: [] });
    expect(saved(s).settings.accent).toEqual({ preset: 'custom', custom: '#ff8800' });
  });

  it('replaceAll() normalises and persists', () => {
    const s = memStorage();
    const store = createStore(s, { now: clock });
    const d = emptyData();
    d.connections = [{ id: 'x', name: ' X ', stage: 'olb', connectionType: 'business', platform: 'LinkedIn', notes: '', date: '2026-10-01', time: '10:00', createdAt: 'c', updatedAt: 'u' }];
    store.replaceAll(d);
    expect(store.get().connections[0]).toMatchObject({ id: 'x', name: 'X', stage: 'olb' });
    expect(saved(s).connections).toHaveLength(1);
  });

  it('reset() clears connections and custom platforms but keeps preferences', () => {
    const store = createStore(memStorage(), { now: clock });
    store.add({ ...input, platform: 'Uni Club' });
    store.setSettings({ weekStartDay: 2, accent: { preset: 'rose' } });
    store.reset();
    expect(store.get().connections).toEqual([]);
    expect(store.get().settings).toMatchObject({ weekStartDay: 2, accent: { preset: 'rose' }, customPlatforms: [] });
  });

  it('loadSample() appends sample records around today, none in the future', () => {
    const store = createStore(memStorage(), { now: clock });
    store.add(input);
    store.loadSample();
    const list = store.get().connections;
    expect(list.length).toBeGreaterThan(5);
    expect(list.some((c) => c.name === 'Finn' && c.stage === 'dtm')).toBe(true);
    const today = localDateStr(NOW);
    for (const c of list) {
      expect(c.date <= today).toBe(true);
      if (c.date === today) expect(c.time <= '09:30').toBe(true);
    }
    expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
  });
});

describe('subscribe', () => {
  it('notifies on every change and stops after unsubscribe', () => {
    const store = createStore(memStorage(), { now: clock });
    const fn = vi.fn();
    const off = store.subscribe(fn);
    const c = store.add(input);
    store.update(c.id, { notes: 'y' });
    store.setSettings({ weekStartDay: 0 });
    store.remove(c.id);
    store.loadSample();
    store.reset();
    store.replaceAll(emptyData());
    expect(fn).toHaveBeenCalledTimes(7);
    off();
    store.add(input);
    expect(fn).toHaveBeenCalledTimes(7);
  });

  it('a listener can unsubscribe another during notification safely', () => {
    const store = createStore(memStorage(), { now: clock });
    const b = vi.fn();
    let offB = () => {};
    store.subscribe(() => offB());
    offB = store.subscribe(b);
    store.add(input);
    expect(b).toHaveBeenCalledTimes(1);
    store.add(input);
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe('persistence and migration', () => {
  it('reloads what it saved', () => {
    const s = memStorage();
    const a = createStore(s, { now: clock });
    a.add(input);
    a.setSettings({ goals: { conversations: 12, masawa: 3, business: 2 }, accent: { preset: 'sky' } });
    const b = createStore(s, { now: clock });
    expect(b.get()).toEqual(a.get());
  });

  it('migrates the old app storage key on first load and keeps the legacy key', () => {
    const legacy = JSON.stringify({
      connections: [
        { id: 'conn_1', name: 'Finn', stage: 'dtm', socials: true, platform: 'In Person', notes: '', date: '2026-10-30', time: '14:35', createdAt: '2026-10-30T03:35:00.000Z', updatedAt: '2026-10-30T03:35:00.000Z' },
        { id: 'conn_2', name: 'Noah', stage: 'connected', socials: true, platform: 'LinkedIn', notes: '', date: '2026-10-29', time: '16:40', createdAt: '2026-10-29T05:40:00.000Z', updatedAt: '2026-10-29T05:40:00.000Z' },
        { id: 'conn_3', name: 'Sarah', stage: 'olb', socials: false, platform: 'TikTok', notes: '', date: '2026-10-29', time: '09:20', createdAt: 'x', updatedAt: 'x' },
      ],
      customPlatforms: ['Uni Club'],
      settings: { weekStartDay: 0 },
    });
    const s = memStorage({ [LEGACY_STORAGE_KEY]: legacy });
    const store = createStore(s, { now: clock });
    const d = store.get();
    expect(d.connections.map((c) => [c.id, c.connectionType])).toEqual([
      ['conn_1', 'social'],
      ['conn_2', 'business'],
      ['conn_3', 'none'],
    ]);
    expect(d.settings.weekStartDay).toBe(0);
    expect(d.settings.customPlatforms).toEqual(['Uni Club', 'TikTok']);
    expect(saved(s)).toEqual(d);
    expect(s.map.get(LEGACY_STORAGE_KEY)).toBe(legacy);
  });

  it('prefers the v2 key over legacy data', () => {
    const v2 = { ...emptyData(), connections: [] };
    v2.settings.weekStartDay = 3;
    const s = memStorage({ [STORAGE_KEY]: JSON.stringify(v2), [LEGACY_STORAGE_KEY]: JSON.stringify({ connections: [{ name: 'Old' }] }) });
    const store = createStore(s, { now: clock });
    expect(store.get().connections).toEqual([]);
    expect(store.get().settings.weekStartDay).toBe(3);
  });

  it('ignores unreadable legacy data without crashing or overwriting it', () => {
    const s = memStorage({ [LEGACY_STORAGE_KEY]: '{oops' });
    const store = createStore(s, { now: clock });
    expect(store.get()).toEqual(emptyData());
    expect(s.map.get(LEGACY_STORAGE_KEY)).toBe('{oops');
  });

  it('backs up a corrupt v2 blob before starting fresh', () => {
    const s = memStorage({ [STORAGE_KEY]: '{"version":2,"connections":[' });
    const store = createStore(s, { now: clock });
    expect(store.get()).toEqual(emptyData());
    expect(s.map.get(`${STORAGE_KEY}_corrupt_${NOW.getTime()}`)).toBe('{"version":2,"connections":[');
    expect(saved(s)).toEqual(emptyData());
  });

  it('repairs a structurally odd v2 blob (bad settings, junk rows)', () => {
    const s = memStorage({ [STORAGE_KEY]: JSON.stringify({ version: 2, connections: [null, { name: 'Ok', date: '2026-10-01', time: '10:00', id: 'k' }], settings: { weekStartDay: 'x', goals: { conversations: -3 } } }) });
    const store = createStore(s, { now: clock });
    expect(store.get().connections.map((c) => c.id)).toEqual(['k']);
    expect(store.get().settings.weekStartDay).toBe(6);
    expect(store.get().settings.goals.conversations).toBe(0);
  });

  it('keeps working in memory when storage throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const store = createStore(throwing, { now: clock });
    const c = store.add(input);
    expect(store.get().connections).toEqual([c]);
  });

  it('falls back to an in-memory store when no storage is given and localStorage is absent', () => {
    vi.stubGlobal('localStorage', undefined);
    try {
      const store = createStore(undefined, { now: clock });
      store.add(input);
      expect(store.get().connections).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('uses globalThis.localStorage by default when present', () => {
    const s = memStorage();
    vi.stubGlobal('localStorage', s);
    try {
      createStore(undefined, { now: clock }).add(input);
      expect(saved(s).connections).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
