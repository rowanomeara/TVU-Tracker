import type { ReactNode } from 'react';
import { STAGES, type ConnType, type StageId } from '../../domain';
import { CONN_TYPE_META } from '../lib/platforms';
import { Icon } from './Icon';

export function StageBadge({ stage, size = 'md' }: { stage: StageId; size?: 'md' | 'lg' }) {
  return (
    <span className={`stage-badge stage-badge--${size}`} data-stage={stage}>
      <span className="stage-badge__dot" aria-hidden="true" />
      {STAGES[stage].label}
    </span>
  );
}

export function ConnChip({ type }: { type: ConnType }) {
  const meta = CONN_TYPE_META[type];
  return (
    <span className={`conn-chip conn-chip--${type}`}>
      <Icon name={meta.icon} size={13} strokeWidth={2} />
      {meta.short}
    </span>
  );
}

export function Avatar({ name, stage, size = 44 }: { name: string; stage: StageId; size?: number }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <span
      className="avatar serif"
      data-stage={stage}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.46) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

interface CardProps {
  title?: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
  as?: 'section' | 'div';
}

export function Card({ title, subtitle, action, className = '', children, as: Tag = 'section' }: CardProps) {
  return (
    <Tag className={`card ${className}`}>
      {(title || action) && (
        <header className="card__head">
          <div className="card__titles">
            {title && <h2 className="card__title">{title}</h2>}
            {subtitle && <p className="card__subtitle">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </Tag>
  );
}
