import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { EASE_OUT } from '../lib/motion';

interface CountUpProps {
  value: number;
  className?: string;
  suffix?: string;
}

/**
 * Counts to the value without re-rendering React. The element reserves the
 * final width in ch (tabular numerals) so nothing around it shifts mid-count.
 */
export function CountUp({ value, className = '', suffix = '' }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef(0);
  const reduce = useReducedMotion();
  const initialText = useRef(`0${suffix}`).current;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const write = (v: number) => {
      current.current = v;
      el.textContent = `${Math.round(v)}${suffix}`;
    };
    // A hidden page gets no animation frames, so a count started now would sit
    // on its first frame until the page is shown. Just print the value.
    if (reduce || current.current === value || document.visibilityState === 'hidden') {
      write(value);
      return;
    }
    const controls = animate(current.current, value, {
      duration: 0.7,
      ease: EASE_OUT,
      onUpdate: write,
    });
    return () => controls.stop();
  }, [value, suffix, reduce]);

  return (
    <span
      ref={ref}
      className={`num ${className}`}
      style={{ display: 'inline-block', minWidth: `${String(Math.round(value)).length + suffix.length}ch` }}
      aria-label={`${value}${suffix}`}
    >
      {initialText}
    </span>
  );
}
