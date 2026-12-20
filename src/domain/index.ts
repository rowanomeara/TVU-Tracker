/**
 * Connection Tracker domain — the only module the UI imports from.
 * Pure TypeScript, no DOM dependencies (storage is injected; localStorage is used
 * only as an optional default by createStore).
 */
export type {
  StageId,
  ConnType,
  Connection,
  Settings,
  AppData,
  Stats,
  ImportPreview,
  // additions beyond the original contract
  WeekStartDay,
  Goals,
  StageInfo,
  DateRange,
  ConnectionFilter,
  FilterQuery,
  GoalKey,
  GoalProgressItem,
  ImportSource,
  ConnectionInput,
  Store,
  StorageLike,
} from './types';

export { STAGES, STAGE_ORDER, DEFAULT_PLATFORMS, CONN_TYPES, CONN_TYPE_LABELS, reached, isConnected, isStageId, isConnType, parseStage, stageRank } from './stages';

export {
  localDateStr,
  localTimeStr,
  addDays,
  weekdayOf,
  weekRange,
  formatRange,
  formatDayHeading,
  formatTime12,
  // additions
  daysBetween,
  eachDay,
  formatShortDate,
  isValidDateStr,
  isValidTimeStr,
  normalizeTimeStr,
  weekSpanLabel,
  WEEKDAY_SHORT,
  WEEKDAY_LONG,
  MONTH_SHORT,
} from './dates';

export { computeStats, filterConnections, groupByDay, goalProgress, weekComparison, sortNewestFirst, inRange, funnelSteps, GOAL_LABELS } from './stats';

export { formatWeeklyReport, formatCandidateCopy } from './report';

export { toCSV, exportJSON, escapeCSVField, CSV_HEADERS } from './csv';

export { parseImport, applyImport } from './importer';
export type { ParseImportOptions } from './importer';

export { createStore, normalizeAppData, sampleConnections, STORAGE_KEY, LEGACY_STORAGE_KEY } from './store';
export type { CreateStoreOptions } from './store';

export { defaultSettings, emptyData, DEFAULT_ACCENT_PRESET } from './normalize';
