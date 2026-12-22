export type StageId = 'connected' | 'olb' | 'masawa' | 'dtm';
export type ConnType = 'none' | 'social' | 'business';
export type WeekStartDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type ThemeMode = 'dark' | 'light';

export interface Connection {
  id: string;
  name: string;
  stage: StageId;
  connectionType: ConnType;
  platform: string;
  notes: string;
  /** YYYY-MM-DD, local calendar date */
  date: string;
  /** HH:MM, 24h local time */
  time: string;
  /** ISO timestamp */
  createdAt: string;
  /** ISO timestamp */
  updatedAt: string;
}

export interface Goals {
  conversations: number;
  masawa: number;
  business: number;
}

export interface Settings {
  /** 0=Sun .. 6=Sat, default 1 (Monday) */
  weekStartDay: WeekStartDay;
  /** per tracking week; 0 = unset */
  goals: Goals;
  accent: { preset: string; custom?: string };
  theme: ThemeMode;
  customPlatforms: string[];
}

export interface AppData {
  version: 2;
  connections: Connection[];
  settings: Settings;
}

export interface StageInfo {
  id: StageId;
  order: 1 | 2 | 3 | 4;
  label: string;
  title: string;
  description: string;
}

export interface DateRange {
  start: string;
  end: string;
}

export interface Stats {
  conversations: number;
  dtm: number;
  /** 0-100 integer, dtm / conversations */
  dtmRate: number;
  /** reached masawa or dtm */
  masawa: number;
  /** reached olb or beyond */
  olb: number;
  /** reached connect = conversations */
  connected: number;
  connections: number;
  social: number;
  business: number;
  /** highest-stage counts */
  stageCounts: Record<StageId, number>;
  /** cumulative funnel */
  reachedCounts: Record<StageId, number>;
  perDay: { date: string; total: number; dtm: number }[];
  platforms: { platform: string; count: number }[];
}

export type ConnectionFilter = 'all' | StageId | 'connected-contact';

export interface FilterQuery {
  filter: ConnectionFilter;
  search: string;
  range?: DateRange;
}

export type GoalKey = 'conversations' | 'masawa' | 'business';

export interface GoalProgressItem {
  key: GoalKey;
  label: string;
  value: number;
  goal: number;
  /** 0-100+ uncapped integer; 0 when goal is unset */
  pct: number;
}

export type ImportSource = 'v2' | 'v1' | 'legacy-storage' | 'array';

export interface ImportPreview {
  added: Connection[];
  updated: Connection[];
  skipped: number;
  warnings: string[];
  customPlatforms: string[];
  settings?: Partial<Settings>;
  /** Extra (not in the original contract): what kind of file was detected. */
  source?: ImportSource;
}

export type ConnectionInput = Omit<Connection, 'id' | 'createdAt' | 'updatedAt'>;

export interface Store {
  get(): AppData;
  subscribe(fn: () => void): () => void;
  add(input: ConnectionInput): Connection;
  update(id: string, patch: Partial<Connection>): void;
  remove(id: string): void;
  setSettings(patch: Partial<Settings>): void;
  replaceAll(d: AppData): void;
  reset(): void;
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
