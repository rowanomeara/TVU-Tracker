import type { IconName } from '../components/Icon';
import type { ConnType } from '../../domain';

export function platformIcon(platform: string): IconName {
  const p = platform.toLowerCase();
  if (p.includes('person')) return 'person';
  if (p.includes('instagram')) return 'instagram';
  if (p.includes('linkedin')) return 'linkedin';
  if (p.includes('whatsapp')) return 'whatsapp';
  if (p.includes('facebook')) return 'facebook';
  if (p.includes('phone') || p.includes('sms') || p.includes('call') || p.includes('text')) return 'phone';
  if (p === 'other') return 'more';
  return 'tag';
}

export const CONN_TYPE_META: Record<ConnType, { label: string; short: string; icon: IconName }> = {
  none: { label: 'No contact details', short: 'No contact', icon: 'none' },
  social: { label: 'Social connection', short: 'Social', icon: 'at' },
  business: { label: 'Business connection', short: 'Business', icon: 'briefcase' },
};
