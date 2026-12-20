import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { localDateStr } from '../../domain';

/**
 * The single source of "today" for the UI. The value only changes when the
 * local calendar date actually rolls over, so week boundaries update on their
 * own if the app is left open across midnight or reopened days later.
 */
function useTodayValue(): string {
  const [today, setToday] = useState(() => localDateStr());

  useEffect(() => {
    const refresh = () => {
      const next = localDateStr();
      setToday((prev) => (prev === next ? prev : next));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  return today;
}

const TodayContext = createContext<string | null>(null);

export function TodayProvider({ children }: { children: ReactNode }) {
  const today = useTodayValue();
  return <TodayContext.Provider value={today}>{children}</TodayContext.Provider>;
}

export function useToday(): string {
  const value = useContext(TodayContext);
  if (value === null) throw new Error('useToday must be used inside TodayProvider');
  return value;
}
