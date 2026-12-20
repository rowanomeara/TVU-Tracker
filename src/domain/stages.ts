import type { ConnType, Connection, StageId, StageInfo } from './types';

export const STAGE_ORDER: StageId[] = ['connected', 'olb', 'masawa', 'dtm'];

export const STAGES: Record<StageId, StageInfo> = {
  connected: {
    id: 'connected',
    order: 1,
    label: 'Connect',
    title: 'Initial Connect / Rapport',
    description: 'Casual conversation, finding common ground, no bridge dropped yet',
  },
  olb: {
    id: 'olb',
    order: 2,
    label: 'OLB',
    title: 'One-Line Bridge',
    description: 'Pivoted to building an asset or personal development',
  },
  masawa: {
    id: 'masawa',
    order: 3,
    label: 'MASAWA',
    title: 'Making Someone Aware of Who’s Available',
    description: 'Shared mentor story and qualifying criteria',
  },
  dtm: {
    id: 'dtm',
    order: 4,
    label: 'DTM',
    title: 'Drop The Message',
    description: 'Direct qualifying question to connect with mentors / book call',
  },
};

export const DEFAULT_PLATFORMS: string[] = ['In Person', 'Instagram', 'LinkedIn', 'Phone / SMS', 'WhatsApp', 'Facebook', 'Other'];

export const CONN_TYPES: ConnType[] = ['none', 'social', 'business'];

export const CONN_TYPE_LABELS: Record<ConnType, string> = {
  none: 'No contact',
  social: 'Social',
  business: 'Business',
};

export function isStageId(v: unknown): v is StageId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(STAGES, v);
}

export function isConnType(v: unknown): v is ConnType {
  return v === 'none' || v === 'social' || v === 'business';
}

/** Maps ids, labels and common aliases ("Connect", "MASAWA", "Drop the message") to a StageId; null if unknown. */
export function parseStage(v: unknown): StageId | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (isStageId(s)) return s;
  switch (s) {
    case 'connect':
    case 'initial connect':
    case 'rapport':
      return 'connected';
    case 'one line bridge':
      return 'olb';
    case 'drop the message':
      return 'dtm';
    default:
      return null;
  }
}

export function stageRank(stage: StageId): number {
  return (STAGES[stage] ?? STAGES.connected).order;
}

/** Cumulative funnel: dtm implies masawa implies olb implies connected. */
export function reached(c: Connection, stage: StageId): boolean {
  const own = isStageId(c.stage) ? c.stage : 'connected';
  return stageRank(own) >= stageRank(stage);
}

/** Got contact details (social or business). */
export function isConnected(c: Connection): boolean {
  return c.connectionType === 'social' || c.connectionType === 'business';
}
