import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { computeStats, formatRange, weekRange, weekSpanLabel } from '../domain';
import { useAppData } from './hooks/useStore';
import { TodayProvider, useToday } from './hooks/useToday';
import { DESKTOP_QUERY, useMediaQuery } from './hooks/useMediaQuery';
import { useKeyboardInset } from './hooks/useKeyboardInset';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { applyAccent, applyTheme, resolveAccent } from './lib/accent';
import { MICRO_SPRING, PILL_SPRING, TAP, TAP_SMALL } from './lib/motion';
import { shortDate } from './lib/dates';
import { BrandMark, Icon, type IconName } from './components/Icon';
import { Button } from './components/Button';
import { Toaster } from './components/Toaster';
import { Dashboard } from './screens/Dashboard';
import { Week } from './screens/Week';
import { Data } from './screens/Data';
import { Settings } from './screens/Settings';
import { CandidateSheet } from './sheets/CandidateSheet';
import { LogSheet } from './sheets/LogSheet';

export type View = 'dashboard' | 'week' | 'data' | 'settings';

const NAV: { id: View; label: string; desktopLabel: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Home', desktopLabel: 'Dashboard', icon: 'home' },
  { id: 'week', label: 'Week', desktopLabel: 'Week', icon: 'bars' },
  { id: 'data', label: 'Data', desktopLabel: 'Data', icon: 'database' },
  { id: 'settings', label: 'Settings', desktopLabel: 'Settings', icon: 'sliders' },
];

const HEADINGS: Record<View, { phone: string; desktop: string; subtitle: string }> = {
  dashboard: {
    phone: 'Connection Tracker',
    desktop: 'Dashboard',
    subtitle: 'Your conversations and pipeline for the week',
  },
  week: { phone: 'Week', desktop: 'Weekly catch-up', subtitle: 'Tallies, pipeline and a report you can share' },
  data: { phone: 'Data', desktop: 'Data', subtitle: 'Export, back up and import your records' },
  settings: { phone: 'Settings', desktop: 'Settings', subtitle: 'Week start, goals and sharing' },
};

function readView(): View {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return NAV.some((n) => n.id === hash) ? (hash as View) : 'dashboard';
}

export type LogTarget = { mode: 'new' } | { mode: 'edit'; id: string };

function Shell() {
  const { connections, settings } = useAppData();
  const today = useToday();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const install = useInstallPrompt();
  useKeyboardInset();

  const [view, setViewState] = useState<View>(readView);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [logTarget, setLogTarget] = useState<LogTarget | null>(null);
  // Kept after the sheet closes so its exit animation still has content to show.
  const [lastLogTarget, setLastLogTarget] = useState<LogTarget>({ mode: 'new' });

  const accentHex = resolveAccent(settings.accent);
  useLayoutEffect(() => {
    applyTheme(settings.theme);
    applyAccent(accentHex, settings.theme);
  }, [accentHex, settings.theme]);

  const setView = useCallback((next: View) => {
    setViewState(next);
    history.replaceState(null, '', `#/${next}`);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onHash = () => setViewState(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openLog = useCallback((target: LogTarget) => {
    setLastLogTarget(target);
    setLogTarget(target);
  }, []);
  const openNew = useCallback(() => openLog({ mode: 'new' }), [openLog]);
  const closeLog = useCallback(() => setLogTarget(null), []);
  const closeCandidate = useCallback(() => setCandidateId(null), []);
  const editCandidate = useCallback(
    (id: string) => {
      setCandidateId(null);
      openLog({ mode: 'edit', id });
    },
    [openLog],
  );

  const week = useMemo(() => weekRange(today, settings.weekStartDay), [today, settings.weekStartDay]);
  const weekStats = useMemo(() => computeStats(connections, week), [connections, week]);
  const candidate = candidateId ? connections.find((c) => c.id === candidateId) ?? null : null;
  const heading = HEADINGS[view];
  const weekSpan = weekSpanLabel(settings.weekStartDay);

  return (
    <div className="app">
      {desktop && (
        <aside className="sidebar">
          <div className="sidebar__panel">
            <div className="sidebar__brand">
              <BrandMark size={32} />
              <span className="sidebar__name serif">Connection Tracker</span>
            </div>
            <nav className="sidebar__nav" aria-label="Main">
              {NAV.map((item) => {
                const active = item.id === view;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    className={`sidebar__link${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setView(item.id)}
                    whileTap={TAP}
                    transition={MICRO_SPRING}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill-desktop"
                        className="sidebar__pill"
                        transition={PILL_SPRING}
                        style={{ borderRadius: 14 }}
                      />
                    )}
                    <Icon name={item.icon} size={20} />
                    <span>{item.desktopLabel}</span>
                  </motion.button>
                );
              })}
            </nav>
            <div className="sidebar__week">
              <p className="sidebar__week-title">This week</p>
              <p className="sidebar__week-range">{formatRange(week.start, week.end)}</p>
              <p className="sidebar__week-count">
                <span className="serif sidebar__week-num">{weekStats.conversations}</span>
                <span>{weekStats.conversations === 1 ? 'conversation' : 'conversations'}</span>
              </p>
              <p className="sidebar__week-note">Week runs {weekSpan}</p>
            </div>
          </div>
        </aside>
      )}

      <div className="main">
        <header className="topbar">
          <div className="topbar__titles">
            <h1 className="topbar__title serif">{desktop ? heading.desktop : heading.phone}</h1>
            {desktop && <p className="topbar__subtitle">{heading.subtitle}</p>}
          </div>
          <div className="topbar__actions">
            <span className="date-chip">
              <Icon name="calendar" size={15} />
              {shortDate(today)}
            </span>
            {desktop && (
              <>
                {view !== 'data' && (
                  <Button variant="secondary" icon="upload" className="topbar__import" onClick={() => setView('data')}>
                    Import data
                  </Button>
                )}
                <Button variant="primary" icon="plus" onClick={openNew}>
                  Log connection
                </Button>
              </>
            )}
          </div>
        </header>

        {/* Switching views is instant: the new view fades in over the old one's
            slot, so navigation never waits on an exit animation finishing. */}
        <motion.main
            key={view}
            className="view"
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {view === 'dashboard' && (
              <Dashboard onOpenCandidate={setCandidateId} onLog={openNew} onNavigate={setView} install={install} />
            )}
            {view === 'week' && <Week onNavigate={setView} />}
            {view === 'data' && <Data />}
            {view === 'settings' && <Settings install={install} />}
          </motion.main>
      </div>

      {!desktop && (
        <nav className="tabbar" aria-label="Main">
          {NAV.slice(0, 2).map((item) => (
            <TabButton key={item.id} item={item} active={item.id === view} onSelect={setView} />
          ))}
          <motion.button
            type="button"
            className="tabbar__add"
            aria-label="Log connection"
            onClick={openNew}
            whileTap={TAP_SMALL}
            transition={MICRO_SPRING}
          >
            <Icon name="plus" size={24} strokeWidth={2} />
          </motion.button>
          {NAV.slice(2).map((item) => (
            <TabButton key={item.id} item={item} active={item.id === view} onSelect={setView} />
          ))}
        </nav>
      )}

      <CandidateSheet candidate={candidate} onClose={closeCandidate} onEdit={editCandidate} />
      <LogSheet open={logTarget !== null} target={logTarget ?? lastLogTarget} onClose={closeLog} />
      <Toaster />
    </div>
  );
}

function TabButton({
  item,
  active,
  onSelect,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onSelect: (view: View) => void;
}) {
  return (
    <motion.button
      type="button"
      className={`tabbar__item${active ? ' is-active' : ''}`}
      aria-current={active ? 'page' : undefined}
      onClick={() => onSelect(item.id)}
      whileTap={TAP_SMALL}
      transition={MICRO_SPRING}
    >
      {active && (
        <motion.span layoutId="nav-pill-phone" className="tabbar__pill" transition={PILL_SPRING} style={{ borderRadius: 18 }} />
      )}
      <Icon name={item.icon} size={22} />
      <span className="tabbar__label">{item.label}</span>
    </motion.button>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TodayProvider>
        <Shell />
      </TodayProvider>
    </MotionConfig>
  );
}
