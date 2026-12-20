import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MICRO_SPRING } from '../lib/motion';

export interface BarDatum {
  key: string;
  /** Single weekday letter under the bar. */
  label: string;
  /** Optional second line (day of month). */
  sub?: string;
  /** Spoken name for assistive tech, e.g. "Sat 14 Nov". */
  name: string;
  total: number;
  dtm?: number;
  isToday?: boolean;
  isFuture?: boolean;
}

interface WeekBarsProps {
  data: BarDatum[];
  /** compact: hero chart, one tone. detailed: stacks the DTM share in mint and always prints counts. */
  variant?: 'compact' | 'detailed';
  tone?: 'default' | 'on-accent';
  unit?: string;
}

const BAR_SPRING = { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 } as const;

export function WeekBars({ data, variant = 'compact', tone = 'default', unit = 'conversations' }: WeekBarsProps) {
  const reduce = useReducedMotion();
  const max = Math.max(4, ...data.map((d) => d.total));
  const todayKey = data.find((d) => d.isToday)?.key ?? null;
  const [selected, setSelected] = useState<string | null>(todayKey);
  const signature = data.map((d) => d.key).join('|');

  // A different week (or the weekday view) resets the highlight to today.
  useEffect(() => {
    setSelected(todayKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return (
    <div className={`bars bars--${variant} bars--${tone}`} role="list" aria-label={`${unit} by day`}>
      {data.map((d, i) => {
        const empty = d.total === 0;
        const heightPct = empty ? 26 : Math.max(26, (d.total / max) * 100);
        const dtmShare = !empty && d.dtm ? Math.min(1, d.dtm / d.total) : 0;
        const isSelected = selected === d.key;
        return (
          <div key={d.key} role="listitem" className="bars__col">
            <button
              type="button"
              className={`bars__hit${isSelected ? ' is-selected' : ''}${d.isToday ? ' is-today' : ''}`}
              aria-label={`${d.name}: ${d.total} ${unit}${typeof d.dtm === 'number' ? `, ${d.dtm} DTM` : ''}`}
              aria-pressed={isSelected}
              onClick={() => setSelected(isSelected && !d.isToday ? todayKey : d.key)}
            >
              <span className="bars__track">
                <motion.span
                  className={`bars__bar${empty ? ' is-empty' : ''}${d.isFuture ? ' is-future' : ''}`}
                  initial={reduce ? false : { height: '0%' }}
                  animate={{ height: `${heightPct}%` }}
                  transition={reduce ? { duration: 0 } : { ...BAR_SPRING, delay: i * 0.03 }}
                >
                  <AnimatePresence initial={false}>
                    {(isSelected || variant === 'detailed') && !(variant === 'detailed' && empty) && (
                      <motion.span
                        key="bubble"
                        className={`bars__bubble num${variant === 'detailed' && !isSelected ? ' is-quiet' : ''}`}
                        initial={{ opacity: 0, scale: 0.85, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.85, y: 4, transition: { duration: 0.1 } }}
                        transition={MICRO_SPRING}
                      >
                        {d.total}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {variant === 'detailed' && dtmShare > 0 && (
                    <motion.span
                      className="bars__dtm"
                      initial={reduce ? false : { height: '0%' }}
                      animate={{ height: `${dtmShare * 100}%` }}
                      transition={reduce ? { duration: 0 } : { ...BAR_SPRING, delay: 0.12 + i * 0.03 }}
                    />
                  )}
                </motion.span>
              </span>
              <span className="bars__label">
                <span className="bars__letter">{d.label}</span>
                {d.sub && <span className="bars__sub num">{d.sub}</span>}
              </span>
              {variant === 'detailed' && (
                <span className={`bars__dtm-count num${d.dtm ? ' has-dtm' : ''}`} aria-hidden="true">
                  {d.dtm ? d.dtm : '–'}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
