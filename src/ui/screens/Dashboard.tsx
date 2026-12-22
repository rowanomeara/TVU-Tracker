import { memo, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  addDays,
  computeStats,
  filterConnections,
  formatRange,
  formatTime12,
  goalProgress,
  groupByDay,
  weekComparison,
  weekRange,
  type Connection,
  type StageId,
} from '../../domain';
import { useAppData } from '../hooks/useStore';
import { useToday } from '../hooks/useToday';
import type { InstallPromptState } from '../hooks/useInstallPrompt';
import { MICRO_SPRING, SHEET_SPRING, TAP } from '../lib/motion';
import { weekBars, weekdayBars } from '../lib/chart';
import { longDate } from '../lib/dates';
import { platformIcon } from '../lib/platforms';
import { Avatar, Card, ConnChip, StageBadge } from '../components/Bits';
import { Button, IconButton } from '../components/Button';
import { CountUp } from '../components/CountUp';
import { Gauge } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { InstallBanner } from '../components/InstallBanner';
import { Segmented, type SegmentedOption } from '../components/Segmented';
import { WeekBars } from '../components/WeekBars';
import type { View } from '../App';

type Scope = 'week' | 'all';
type ListFilter = 'all' | StageId | 'connected-contact';

const SCOPE_OPTIONS: SegmentedOption<Scope>[] = [
  { value: 'week', label: 'This week' },
  { value: 'all', label: 'All time' },
];

const FILTER_OPTIONS: SegmentedOption<ListFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'dtm', label: 'DTM' },
  { value: 'masawa', label: 'MASAWA' },
  { value: 'olb', label: 'OLB' },
  { value: 'connected', label: 'Casual Convo' },
  { value: 'connected-contact', label: 'Connected' },
];

const PAGE_SIZE = 30;

interface DashboardProps {
  onOpenCandidate: (id: string) => void;
  onLog: () => void;
  onNavigate: (view: View) => void;
  install: InstallPromptState;
}

function deltaPhrase(delta: number): string {
  if (delta === 0) return 'Same as last week';
  const n = Math.abs(delta);
  return `${n} ${delta > 0 ? 'more' : 'fewer'} than last week`;
}

export function Dashboard({ onOpenCandidate, onLog, onNavigate, install }: DashboardProps) {
  const { connections, settings } = useAppData();
  const today = useToday();
  const [scope, setScope] = useState<Scope>('week');
  const [filter, setFilter] = useState<ListFilter>('all');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLElement>(null);

  const week = useMemo(() => weekRange(today, settings.weekStartDay), [today, settings.weekStartDay]);
  const weekStats = useMemo(() => computeStats(connections, week), [connections, week]);
  const prevStats = useMemo(
    () => computeStats(connections, weekRange(addDays(week.start, -7), settings.weekStartDay)),
    [connections, week, settings.weekStartDay],
  );
  const allStats = useMemo(() => computeStats(connections), [connections]);
  const stats = scope === 'week' ? weekStats : allStats;
  const delta = useMemo(() => weekComparison(weekStats, prevStats), [weekStats, prevStats]);
  const goals = useMemo(() => goalProgress(weekStats, settings.goals), [weekStats, settings.goals]);
  const anyGoal = goals.some((g) => g.goal > 0);

  const bars = useMemo(
    () => (scope === 'week' ? weekBars(weekStats, week, today) : weekdayBars(connections, settings.weekStartDay, today)),
    [scope, weekStats, week, today, connections, settings.weekStartDay],
  );

  const firstDate = useMemo(
    () => connections.reduce<string | null>((min, c) => (min === null || c.date < min ? c.date : min), null),
    [connections],
  );

  const filtered = useMemo(
    () => filterConnections(connections, { filter, search: search.trim() }),
    [connections, filter, search],
  );
  const groups = useMemo(() => groupByDay(filtered.slice(0, limit), today), [filtered, limit, today]);
  const filtering = filter !== 'all' || search.trim() !== '';

  const focusList = (next: ListFilter) => {
    setFilter(next);
    setSearch('');
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scopeNote =
    scope === 'week'
      ? deltaPhrase(delta.conversations)
      : firstDate
        ? `Since ${longDate(firstDate)}`
        : 'Nothing logged yet';

  return (
    <div className="dash">
      <InstallBanner install={install} />
      <section className="card hero" aria-label="Conversations">
        <header className="hero__head">
          <h2 className="hero__title">Conversations</h2>
          <Segmented
            id="scope"
            label="Time range"
            value={scope}
            options={SCOPE_OPTIONS}
            onChange={setScope}
            size="sm"
            tone="on-accent"
          />
        </header>
        <div className="hero__figure">
          <CountUp value={stats.conversations} className="serif hero__number" />
          <p className="hero__note">
            <span className="hero__range">
              {scope === 'week' ? formatRange(week.start, week.end) : 'All time, by weekday'}
            </span>
            <span>{scopeNote}</span>
          </p>
        </div>
        <WeekBars data={bars} tone="on-accent" />
      </section>

      <Card
        className="goals"
        title="Weekly goals"
        subtitle={formatRange(week.start, week.end)}
        action={<IconButton icon="arrowUpRight" label="Edit goals in Settings" tone="outline" onClick={() => onNavigate('settings')} />}
      >
        <div className="goals__row">
          {goals.map((g) => (
            <Gauge key={g.key} label={g.label} value={g.value} goal={g.goal} pct={g.pct} />
          ))}
        </div>
        {!anyGoal && (
          <button type="button" className="goals__prompt" onClick={() => onNavigate('settings')}>
            <Icon name="target" size={18} />
            <span>Set goals in Settings to track your week</span>
            <Icon name="chevronRight" size={16} />
          </button>
        )}
      </Card>

      <div className="metrics">
        <MetricCard
          label="DTMs"
          value={stats.dtm}
          note={stats.conversations > 0 ? `${stats.dtmRate}% of conversations` : 'No conversations yet'}
          tone="mint"
          actionLabel="Show DTM candidates"
          onAction={() => focusList('dtm')}
        />
        <MetricCard
          label="Connections"
          value={stats.connections}
          note={`${stats.social} social, ${stats.business} business`}
          actionLabel="Show connected candidates"
          onAction={() => focusList('connected-contact')}
        />
        <MetricCard
          label="MASAWA"
          value={stats.masawa}
          note="Reached MASAWA or beyond"
          actionLabel="Show MASAWA candidates"
          onAction={() => focusList('masawa')}
        />
        <MetricCard
          label="Conversations"
          value={stats.conversations}
          note={scope === 'week' ? `${prevStats.conversations} last week` : `${weekStats.conversations} this week`}
          actionLabel="Open the weekly view"
          onAction={() => onNavigate('week')}
        />
      </div>

      <section className="recent" ref={listRef} aria-label="Recent candidates">
        <header className="recent__head">
          <h2 className="section-title serif">Recent candidates</h2>
          <span className="recent__count num">
            {filtering ? `${filtered.length} of ${connections.length}` : connections.length}
          </span>
        </header>

        <div className="recent__tools">
          <label className="search">
            <Icon name="search" size={18} />
            <span className="visually-hidden">Search candidates</span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(PAGE_SIZE);
              }}
              placeholder="Search name, platform or notes"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {search && (
              <button type="button" className="search__clear" aria-label="Clear search" onClick={() => setSearch('')}>
                <Icon name="close" size={14} strokeWidth={2.2} />
              </button>
            )}
          </label>
          <Segmented
            id="list-filter"
            label="Filter candidates"
            value={filter}
            options={FILTER_OPTIONS}
            onChange={(next) => {
              setFilter(next);
              setLimit(PAGE_SIZE);
            }}
            variant="chips"
            size="sm"
          />
        </div>

        {connections.length === 0 ? (
          <div className="empty">
            <p className="empty__title serif">No conversations logged yet</p>
            <p className="empty__body">Log each conversation as it happens and your week builds itself here.</p>
            <Button variant="primary" icon="plus" onClick={onLog}>
              Log connection
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <p className="empty__title serif">Nothing matches</p>
            <p className="empty__body">Try a different filter or search term.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setFilter('all');
                setSearch('');
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="recent__groups">
            {groups.map((group) => (
              <div className="day" key={group.date}>
                <motion.h3 layout="position" transition={SHEET_SPRING} className="day__heading">
                  <span>{group.heading}</span>
                  <span className="day__count num">{group.items.length}</span>
                </motion.h3>
                <div className="day__list">
                  {group.items.map((c) => (
                    <CandidateCard key={c.id} candidate={c} onOpen={onOpenCandidate} />
                  ))}
                </div>
              </div>
            ))}
            {filtered.length > limit && (
              <Button variant="secondary" block onClick={() => setLimit((n) => n + 60)}>
                Show more ({filtered.length - limit} older)
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

interface MetricCardProps {
  label: string;
  value: number;
  note: string;
  tone?: 'default' | 'mint';
  actionLabel: string;
  onAction: () => void;
}

function MetricCard({ label, value, note, tone = 'default', actionLabel, onAction }: MetricCardProps) {
  return (
    <motion.button
      type="button"
      className={`card metric metric--${tone}`}
      onClick={onAction}
      aria-label={`${label}: ${value}. ${note}. ${actionLabel}`}
      whileTap={TAP}
      transition={MICRO_SPRING}
    >
      <span className="metric__head">
        <span className="metric__label">{label}</span>
        <span className="metric__arrow" aria-hidden="true">
          <Icon name="arrowUpRight" size={18} />
        </span>
      </span>
      <CountUp value={value} className="serif metric__value" />
      <span className="metric__note">{note}</span>
    </motion.button>
  );
}

const CandidateCard = memo(function CandidateCard({
  candidate: c,
  onOpen,
}: {
  candidate: Connection;
  onOpen: (id: string) => void;
}) {
  return (
    <motion.button
      type="button"
      layoutId={`candidate-${c.id}`}
      className="cand"
      style={{ borderRadius: 22 }}
      transition={SHEET_SPRING}
      onClick={() => onOpen(c.id)}
      whileTap={TAP}
    >
      <motion.span layout="position" transition={SHEET_SPRING} className="cand__inner">
        <Avatar name={c.name} stage={c.stage} />
        <span className="cand__main">
          <span className="cand__top">
            <span className="cand__name">{c.name}</span>
            <StageBadge stage={c.stage} />
          </span>
          <span className="cand__meta">
            <span className="cand__platform">
              <Icon name={platformIcon(c.platform)} size={14} />
              {c.platform}
            </span>
            <span className="cand__time num">{formatTime12(c.time)}</span>
            <ConnChip type={c.connectionType} />
          </span>
          {c.notes && <span className="cand__notes">{c.notes}</span>}
        </span>
        <Icon name="chevronRight" size={18} className="cand__chevron" />
      </motion.span>
    </motion.button>
  );
});
