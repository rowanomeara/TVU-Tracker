import { motion } from 'motion/react';
import { MICRO_SPRING, PILL_SPRING, TAP } from '../lib/motion';
import { Icon, type IconName } from './Icon';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  /** Small trailing count, e.g. on filter pills. */
  count?: number;
}

interface SegmentedProps<T extends string> {
  /** Unique per control: it namespaces the sliding indicator. */
  id: string;
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** track: one shared trough with equal segments. chips: free-width pills that can scroll. */
  variant?: 'track' | 'chips';
  size?: 'sm' | 'md';
  tone?: 'default' | 'on-accent';
  className?: string;
}

export function Segmented<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  variant = 'track',
  size = 'md',
  tone = 'default',
  className = '',
}: SegmentedProps<T>) {
  return (
    <motion.div
      role="radiogroup"
      aria-label={label}
      className={`seg seg--${variant} seg--${size} seg--${tone} ${className}`}
      layoutScroll={variant === 'chips'}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <motion.button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            className={`seg__item${active ? ' is-active' : ''}`}
            onClick={() => {
              if (!active) onChange(option.value);
            }}
            whileTap={TAP}
            transition={MICRO_SPRING}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${id}`}
                className="seg__pill"
                transition={PILL_SPRING}
                style={{ borderRadius: 999 }}
              />
            )}
            <span className="seg__content">
              {option.icon && <Icon name={option.icon} size={16} />}
              <span>{option.label}</span>
              {typeof option.count === 'number' && <span className="seg__count num">{option.count}</span>}
            </span>
          </motion.button>
        );
      })}
    </motion.div>
  );
}
