import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CountUp } from './CountUp';
import { Icon } from './Icon';

interface GaugeProps {
  label: string;
  value: number;
  goal: number;
  /** Uncapped percentage; the arc itself stops at 100. */
  pct: number;
}

const ARC = 'M 12 64 A 48 48 0 0 1 108 64';

/**
 * Semicircle goal gauge. The unfilled part of the track is hatched (the same
 * language as empty days in the bar chart); a met goal switches to mint.
 */
export function Gauge({ label, value, goal, pct }: GaugeProps) {
  const hatchId = useId();
  const reduce = useReducedMotion();
  const hasGoal = goal > 0;
  const met = hasGoal && pct >= 100;
  const fraction = hasGoal ? Math.max(0, Math.min(1, pct / 100)) : 0;
  const color = met ? 'var(--mint)' : 'var(--accent)';

  return (
    <div className={`gauge${met ? ' is-met' : ''}${hasGoal ? '' : ' is-unset'}`}>
      <div className="gauge__dial">
        <svg viewBox="0 0 120 72" role="img" aria-label={hasGoal ? `${label}: ${value} of ${goal}` : `${label}: ${value}, no goal set`}>
          <defs>
            <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" fill="rgba(255,255,255,0.035)" />
              <rect width="1.4" height="5" fill="rgba(255,255,255,0.17)" />
            </pattern>
          </defs>
          <path d={ARC} fill="none" stroke={`url(#${hatchId})`} strokeWidth="11" strokeLinecap="round" />
          <motion.path
            d={ARC}
            fill="none"
            stroke={color}
            strokeWidth="11"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: fraction, opacity: fraction > 0 ? 1 : 0 }}
            transition={
              reduce
                ? { duration: 0 }
                : { pathLength: { type: 'spring', stiffness: 60, damping: 18, mass: 1 }, opacity: { duration: 0.15 } }
            }
          />
        </svg>
        <div className="gauge__readout">
          <CountUp value={value} className="serif gauge__value" />
          <span className="gauge__goal num">{hasGoal ? `of ${goal}` : 'no goal'}</span>
        </div>
      </div>
      <div className="gauge__label">{label}</div>
      <div className="gauge__status">
        {!hasGoal ? (
          <span className="gauge__chip gauge__chip--muted">Not set</span>
        ) : met ? (
          <span className="gauge__chip gauge__chip--met">
            <Icon name="check" size={13} strokeWidth={2.2} />
            Goal met
          </span>
        ) : (
          <span className="gauge__chip">
            <CountUp value={Math.round(pct)} suffix="%" />
          </span>
        )}
      </div>
    </div>
  );
}
